/* A winter stand for the Alpine lookout. World units are metres, Y is up.
   The shared foliage sheet is painted once, in memory, at load. */
function buildForest(THREE,scene,heightAt){
  const T=THREE, group=new T.Group();
  group.name='Alpine • winter woodland';
  let seed=0x143b6889;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rng=(a,b)=>a+(b-a)*rand(),take=a=>a[Math.floor(rand()*a.length)];
  const {abs,cos,sin,PI,hypot,min,max,pow,floor}=Math,tau=2*PI;
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const foliage=canvas(1536,1536), atlas=foliage.getContext('2d');
  function ink(c,x,y,X,Y,r,col){
    c.strokeStyle=col;c.lineWidth=r;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function dab(c,x,y,w,h,a,col){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fill();
  }
  const greens=['#202927','#26332f','#2c3836','#37423b','#485349','#626e5d','#525949'];
  // Each spray is a whole bough with compound drooping shoots, exposed bark
  // and discontinuous pillows of fresh snow. The thin edges remain transparent.
  function bough(id){
    const b=canvas(512,256),c=b.getContext('2d');
    c.lineCap='round';
    const rise=rng(-23,18),fall=rng(13,35),drape=rng(.75,1.12),gap=id%2===0?.10:.19;
    const point=t=>[9+t*478,95+rise*t+fall*Math.sin(t*3.5)-35*t**6];
    const settle=[];
    for(let j=0;j<17;j++){
      const [x,y]=point(j/17),[xx,yy]=point((j+1)/17);
      ink(c,x,y,xx,yy,1+10*(1-j/17),'#493d34');
      ink(c,x,y-2,xx,yy-2,1+2.5*(1-j/17),'#877362');
    }
    for(let side of [1,-1])for(let k=0;k<32;k++){
      const f=(k+rng(.1,.89))/34;
      if(rand()<gap)continue;
      const [x,y]=point(f);
      let size=(.5+.63*sin((.10+.9*f)*PI))*(1-.51*f)*rng(.62,1.11)*drape;
      const dx=rng(45,105)*size,dy=(side>0?rng(55,119):rng(-63,-32))*size;
      const stem=t=>[x+dx*t+10*sin(t*2.7),y+dy*t+(.9+f)*11*sin(3.1*t)];
      const col=take(greens);
      for(let i=0;i<11;i++){
        let t=i/11,[u,v]=stem(t),[U,W]=stem(t+.093);
        ink(c,u,v,U,W,(1-t*.6)*4.6,col);
        if(i<1)continue;
        for(let q of [-1,1]){
          if(rand()<.10)continue;
          const rad=(side>0?.74:-.37)+q*rng(.36,1.08)+.43*t;
          const l=rng(19,37)*(.96-.37*t)*(.35+.67*size);
          const ex=u+cos(rad)*l,ey=v+sin(rad)*l;
          ink(c,u,v,ex,ey,3,take(greens));
          for(let j=0;j<8;j++){
            const a=rng(.1,1),ax=u+(ex-u)*a,ay=v+(ey-v)*a;
            let r=rad+rng(-1,1),len=rng(4,12);
            ink(c,ax,ay,ax+cos(r)*len,ay+sin(r)*len,rng(.8,2.1),take(greens));
          }
          if(rand()<.25)ink(c,u,v-1,ex,ey-1,1.7,take(['#879397','#9caaad','#6b827f']));
        }
      }
      if(rand()>(side===-1?.09:.35))settle.push([x,y,dx,dy,size,side]);
    }
    for(let [x,y,dx,dy,size,side] of settle){
      let t0=rng(0,.34),end=rng(.58,1.01),r=rng(6,13)*(.32+.9*size)*(id===3?.67:1);
      if(side>0)r*=.67;
      let a=atan(dx,dy);
      const tone=take(['#a2b1bd','#aab9c9','#b6c5d3','#d5dce6']);
      for(let i=0;i<10;i++){
        const f=t0+(end-t0)*i/10;
        if(rand()<.13)continue;
        const u=x+dx*f+10*sin(f*2.7),v=y+dy*f+13*sin(3.1*f)-3;
        const w=rng(.64,1.24)*r*(1-f*.24);
        dab(c,u,v+3,w*1.65,w*.96,a,'#758692');
        dab(c,u,v,w*1.62,w,a,tone);
        dab(c,u,v-w*.50,w*1.43,w*.68,a,take(['#d7e0eb','#edf1f4','#cbd8e5','#e7eef0']));
        if(rand()<.62)dab(c,u+rng(-4,4),v-w*.98,w*.91,w*.35,a,'#fafafa');
        for(let d=0;d<4;d++){
          let x1=u+rng(-2,2)*w,y1=v+rng(-2,1.7)*w;
          dab(c,x1,y1,rng(1,3),rng(.8,2),a,tone);
        }
      }
    }
    return b;
  }
  function atan(dx,dy){return Math.atan2(dy,dx)}
  const sprays=[0,1,2,3].map(bough);
  for(let i=0;i<4;i++)atlas.drawImage(sprays[i],i%2*512,floor(i/2)*256);
  // Frosted tips on birch trees. Recursion generates a leafless branch in
  // local image coordinates. Variants are reused on the thinner shoots.
  function twigs(c,x,y,a,length,d,w){
    let u=x,v=y;
    let n=4;
    for(let i=0;i<n;i++){
      a+=rng(-.22,.22);
      let X=u+cos(a)*length/n,Y=v+sin(a)*length/n;
      const r=w*(1-i*.14);
      ink(c,u,v,X,Y,r,take(['#584e4b','#514541','#493f3d','#827875']));
      if(w>1.5&&rand()>.16)ink(c,u,v-r*.4,X,Y-r*.4,r*.52,take(['#bac8d6','#e3eef7','#cedae6']));
      if(d>0&&i>0)
        twigs(c,X,Y,a+((i+d)%2?1:-1)*rng(.31,.96),length*rng(.41,.82),d-1,max(.77,r*.59));
      u=X;v=Y;
    }
  }
  const sprayTwig=canvas(512,512),bt=sprayTwig.getContext('2d');
  bt.lineCap='round';
  for(let i=0;i<3;i++)twigs(bt,22,280,rng(-.32,.07),192,4,7);
  atlas.drawImage(sprayTwig,1024,0);
  // Tree silhouettes beyond the near trunks. Their branches derive from
  // the same sprays as the three-dimensional trees.
  for(let i=0;i<6;i++){
    const b=canvas(256,1024),c=b.getContext('2d');
    c.lineCap='round';
    const lean=rng(-.18,.18),xAt=t=>128+lean*(t*t-.25)*105+sin(4*t)*2;
    if(i<4){
      const offset=i===2?.26:rng(.05,.15);
      for(let q=0;q<16;q++)ink(c,xAt(q/16),1005-974*q/16,xAt((q+1)/16),1005-974*(q+1)/16,13-11*q/16,'#483d36');
      for(let j=0;j<54;j++){
        const t=offset+(j+rng(-.21,.21))/54*(1-offset);
        if(rand()<.055)continue;
        let thick=(1-.88*t)*(.67+.38*sin(PI*t));
        for(let k=0;k<4;k++){
          const size=thick*rng(70,151);
          c.save();c.translate(xAt(t),1005-t*977+rng(-7,6));
          c.scale(k%2?1:-1,1);
          c.rotate(.42-.84*t+rng(-.21,.39));
          c.filter='none';
          c.drawImage(take(sprays),-3,-size*.27,size,size*.71);
          c.restore();
        }
      }
      for(let j=0;j<14;j++){
        const y=23+j*2.62,side=j%2?1:-1;
        const dy=rng(-7,20),len=rng(2,9)*(.34+j/12),th=rng(.9,2.3),green=take(greens);
        const px=xAt(1)+side*len;
        ink(c,xAt(1),y,px,y+dy*.34,th,green);
        ink(c,xAt(1),y-1,px,y+dy*.34-1,th*.61,'#c1cada');
      }
      ink(c,xAt(1),45,xAt(1),19,1.4,'#596663');
    }else{
      for(let z=0;z<3;z++){
        const l=rng(-53,54),ty=rng(693,918);
        let X=128,Y=1005;
        for(let j=1;j<=19;j++){
          const t=j/19,x=128+l*t+rng(-3,3),y=1005-t*ty;
          let r=9*(1-t)+1;
          ink(c,X,Y,x,y,r,'#665b56');ink(c,X+1,Y,x+1,y,r*.66,'#d5d8db');
          if(t>.26&&rand()<.77){
            c.save();c.translate(x,y);c.scale(rand()<.5?1:-1,1);
            c.rotate(rng(-1.14,-.42));const scale=rng(.26,.48);
            c.scale(scale,scale*.77);c.drawImage(sprayTwig,-20,-278);c.restore();
          }
          X=x;Y=y;
        }
      }
    }
    atlas.drawImage(b,i*256,512);
  }
  const bark=canvas(512,512),bc=bark.getContext('2d');
  bc.fillStyle='#52443c';bc.fillRect(0,0,256,512);
  bc.fillStyle='#c4c0b4';bc.fillRect(256,0,256,512);
  for(let i=0;i<3300;i++){
    let x=256*rand(),y=512*rand();
    ink(bc,x,y,x+rng(-3,3),y+rng(4,62),rng(.4,5.5),take(['#665851','#76645a','#372f2b','#413937','#514740','#564841','#69574d']));
  }
  bc.save();bc.beginPath();bc.rect(256,0,256,512);bc.clip();
  for(let i=0;i<1200;i++){
    let x=256+256*rand(),y=512*rand();
    ink(bc,x,y,x+rng(5,45),y+rng(-2,3),rng(1,6),take(['#bcc0bf','#d0cbc4','#a49e94','#ccc8c4','#c3bfb7','#e7e6df']));
    if(i%4===0)ink(bc,x,y,x+rng(2,20),y-1,rng(.5,2.4),take(['#908981','#918a7e','#363535']));
  }
  for(let i=0;i<43;i++){
    let x=256+256*rand(),y=512*rand(),w=rng(4,27),h=rng(1.5,9);
    for(let j=0;j<8;j++)dab(bc,x+rng(-w,w)*.6,y+rng(-h,h)*.5,rng(.19,.9)*w,rng(.23,.83)*h,rng(-.18,.2),take(['#383839','#474345','#3e3a38','#615c56']));
    ink(bc,x-w,y-h*.7,x+w*.6,y-h*1.13,1.8,'#edece9');
  }
  bc.restore();
  const sampler=(c)=>{
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=2;
    return tex;
  };
  const foliageMap=sampler(foliage),woodMap=sampler(bark);woodMap.wrapT=T.RepeatWrapping;
  const foliageMat=new T.MeshLambertMaterial({map:foliageMap,side:T.DoubleSide,alphaTest:.27,vertexColors:true});
  // Normals describe a crown rather than its individual cutout planes.
  foliageMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 winterWorld;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
       #include <worldpos_vertex>
       vec4 branch=vec4(transformed,1.);
       #ifdef USE_INSTANCING
       branch=instanceMatrix*branch;
       #endif
       winterWorld=(modelMatrix*branch).xyz;
     `);
     shader.uniforms.timberSun=u.warm;
     shader.fragmentShader='varying vec3 winterWorld; uniform float timberSun;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 p=winterWorld;
       float inside=smoothstep(6.,10.,p.z);
       float Y=p.y-.12*max(0.,p.z-9.)-smoothstep(4.,14.,abs(p.x))*.91;
       float d=sin(dot(p.xz,vec2(.47,-.33)))+sin(dot(p.xz,vec2(.132,.382)));
       float lamplight=smoothstep(4.2,13.4,Y+d*1.6)*(.35+.65*max(0.,dot(inverseTransformDirection(normal,viewMatrix),normalize(vec3(-.78,.40,-.82)))));
       float center=smoothstep(2.0,12.35,Y+.52*d);
       float mid=.5+.5*sin(p.x*.24+p.z*.33);
       vec3 fill=vec3(.34,.52,.78)+vec3(.70,.70,.63)*center;
       vec3 gleam=vec3(3.15,1.18,.28)*timberSun*lamplight*(.78+mid*.53);
       outgoingLight*=mix(vec3(1.),fill+gleam,inside);
       #include <opaque_fragment>
     `);
     shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
  };
  const trunkMat=new T.MeshLambertMaterial({map:woodMap,side:T.DoubleSide,vertexColors:true});
  const shadowMat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,fog:false});
  const batch=()=>({p:[],n:[],uv:[],rgb:[],i:[]});
  let trunks=batch();const leafs=[batch(),batch(),batch()],shadows=batch();
  let crowns=leafs[1];
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  function put(b,P,N,u,h,q){
    b.p.push(P.x,P.y,P.z);b.n.push(N.x,N.y,N.z);b.uv.push(u,h);
    if(typeof q==='number')b.rgb.push(q,q,q);else b.rgb.push(...q);
  }
  function item(b,name,material,alpha=false){
    if(!b.i.length)return;
    const g=new T.BufferGeometry();
    const attr=(key,arr,size)=>g.setAttribute(key,new T.Float32BufferAttribute(arr,size));
    attr('position',b.p,3);attr('normal',b.n,3);attr('uv',b.uv,2);attr('color',b.rgb,alpha?4:3);
    g.setIndex(b.i);g.computeBoundingSphere();
    let m=new T.Mesh(g,material);m.name=name;
    m.castShadow=false;m.receiveShadow=false;
    group.add(m);
  }
  function cylinder(path,radii,white,segments=6,tint=1){
    let k=trunks.p.length/3,phase=rand()*.16,h=rand(),off=rand()*.15,rot=rand()*tau;
    let basis;
    for(let i=0;i<path.length;i++){
      if(i)h+=path[i].distanceTo(path[i-1])/(white?.97:1.65);
      const d=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize();
      if(!basis)basis=abs(d.z)<.92?v(0,0,1):v(1,0,0);
      const w=d.clone().cross(basis).normalize();basis=w.clone().cross(d);
      for(let j=0;j<=segments;j++){
        const a=rot+j*tau/segments;
        let n=basis.clone().multiplyScalar(cos(a)).addScaledVector(w,sin(a));
        let p=path[i].clone().addScaledVector(n,radii[i]*(1+sin(3*a+i*.8)*.049));
        const q=tint*(i===0?.64:.94+sin(a*4)*.07);
        put(trunks,p,n,(white?.509:.009)+off+j/segments*(.465-off),h+phase,q);
        if(i&&j){
          let b=k-1-segments;
          trunks.i.push(b-1,b,k-1,b,k,k-1);
        }
        k++;
      }
    }
  }
  function card(center,A,B,uv,norm,low,high){
    let k=crowns.p.length/3;
    const [x,y,w,h]=uv;
    for(let i=0;i<4;i++){
      const s=i%2,t=i>=2?1:0;
      const p=center.clone().addScaledVector(A,s-.5).addScaledVector(B,t-.5);
      put(crowns,p,norm,(x+s*w)/1536,1-(y+(1-t)*h)/1536,s?high:low);
    }
    crowns.i.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  function bentSpray(start,axis,wing,uv,N,bright,bend,sway,segments){
    let k=crowns.p.length/3;
    for(let j=0;j<=segments;j++){
      const f=j/segments,arc=sin(f*PI),amp=.45+.57*sin(f*2.55);
      let center=start.clone().addScaledVector(axis,f).addScaledVector(wing,sway*arc);
      center.y-=bend*arc;
      const normal=N.clone();normal.y+=f*.22;normal.normalize();
      for(let t=0;t<=1;t++){
        const p=center.clone().addScaledVector(wing,(t-.5)*amp);
        put(crowns,p,normal,(uv[0]+f*uv[2])/1536,1-(uv[1]+(1-t)*uv[3])/1536,bright*(.44+.61*f));
      }
      if(j>0)crowns.i.push(k-2,k,k-1,k-1,k,k+1);
      k+=2;
    }
  }
  const stamp=[0,1,2,3].map(i=>[i%2*512+3,floor(i/2)*256+3,506,250]);
  const twigUV=[1028,4,504,504];
  const UP=v(0,1,0);
  function rootShadow(x,z,r,q,s=8){
    let m=shadows.p.length/3;
    for(let i=0;i<=3;i++)for(let j=0;j<s;j++){
      let a=j*tau/s,t=[0,.20,.60,1][i],u=x+r*t*cos(a),w=z+r*t*.87*sin(a);
      put(shadows,v(u,heightAt(u,w)+.008,w),UP,0,0,[.012,.022,.042,q*[1,.68,.28,0][i]]);
      if(i){
        const next=j===s-1?m-s+1:m+1;
        shadows.i.push(m-s,m,next,next,next-s,m-s);
      }
      m++;
    }
  }
  function fir(x,z,h,fine){
    const y=heightAt(x,z),leanX=rng(-.03,.03),leanZ=rng(-.02,.025),diam=rng(.014,.025)*h;
    const origin=t=>v(x+leanX*h*t+.027*sin(7*t),y+h*t,z+leanZ*h*t+.019*cos(11*t));
    const foot=min(.34,max(.035,rng(.24,1.64)/h));
    const span=min(2.52,h*rng(.135,.205)),tone=rng(.76,1.15);
    const pts=[],rs=[];
    let steps=fine?10:6;
    for(let j=0;j<=steps;j++){
      const t=j?j/steps:-.34/h;
      pts.push(origin(t));rs.push(diam*.56*pow(max(.023,1-t),.8)*(j===0?1.33:1));
    }
    cylinder(pts,rs,false,fine?9:6,.87);
    rootShadow(x,z,max(.65,span*1.15),.43);
    let tiers=round((fine?1.74:1.21)*h+4),off=rand()*tau;
    for(let j=0;j<tiers;j++){
      let count=round(rng(4,7)*(j>tiers-4?.72:1)),wobble=rng(.86,1.16);
      off+=rng(.98,1.63);
      for(let k=0;k<count;k++){
        const t=foot+(1-foot)*(j+rng(-.32,.64))/tiers;
        const a=off+tau*k/count+rng(-.36,.36),l=cos(a),r=sin(a);
        let len=span*min(1.04,pow(max(.015,1-t),.73)*1.27)*wobble*rng(.63,1.20);
        if(t<.15)len*=.89;
        let drop=len*(rng(-.44,-.026)+.36*t)+.33*t**8;
        const root=origin(t);
        if(root.y+drop<y+.25)drop=y+.27-root.y;
        let heading=v(l*len,drop,r*len);
        
        let val=tone*(.42+.82*t)*rng(.79,1.18),normal=v(.5*l,.80,.5*r);
        const side=v(-r,0,l),angle=rng(.34,.94),size=rng(.50,.74)*len;
        const spr=take(stamp);
        let sag=len*rng(.054,.179);
        for(let j=0;j<2;j++){
          let tilt=j?angle:PI-angle;
          let wing=side.clone().multiplyScalar(size*cos(tilt)).addScaledVector(UP,size*sin(tilt));
          const nr=normal.clone().addScaledVector(side,j?-.3:.3).normalize();
          bentSpray(root,heading,wing,j?spr:take(stamp),nr,val,sag,j?.096:-.13,fine?4:3);
        }
        if(fine&&len>.58&&t<.76&&k%2===0){
          const p=root.clone().addScaledVector(heading,.48);p.y-=sag;
          const end=root.clone().addScaledVector(heading,.87);
          cylinder([root,p,end],[.018*len,.0095*len,.002],false,4,.91);
        }
      }
    }
    for(let i=0;i<9;i++){
      let a=i*2.4,ax=cos(a),az=sin(a),pos=origin(.928+.006*i),n=.32-i*.027;
      let dir=v(n*ax,(.022+i*.003)*h,n*az);
      card(pos.clone().addScaledVector(dir,.45),dir,v(-.21*az,.091,.21*ax),take(stamp),v(ax*.48,.85,az*.48),.52,.91);
    }
  }
  function round(x){return Math.round(x)}
  function birch(x,z,h,fine){
    const height=heightAt(x,z);
    const count=fine?(rand()<.58?2:1):1;
    const orient=rand()*tau;
    rootShadow(x,z,min(1.23,h*.118),.31);
    for(let c=0;c<count;c++){
      const a=orient+PI*c;
      const leanX=cos(a)*rng(.062,.165),leanZ=sin(a)*rng(.055,.17),H=h*rng(.82,1.06);
      const rad=H*rng(.0076,.0124),j0=rand()*tau;
      const main=t=>v(x+leanX*(H*t+.72)+.095*sin(6*t+j0)+.04*sin(t*21),height+H*t,z+leanZ*(H*t+.65)+.082*sin(8*t)+.05*cos(30*t));
      let path=[],radii=[];
      for(let j=0;j<=12;j++){
        const t=j?j/12:-.20/H;
        path.push(main(t));radii.push(rad*max(.067,1-.96*t)*(j===0?1.27:1));
      }
      cylinder(path,radii,true,fine?8:5);
      let layers=fine?29:17;
      for(let j=0;j<layers;j++){
        const t=.19+(j+rand())/layers*.78;
        const dir=a+j*2.4+rng(-.7,.7),l=cos(dir),r=sin(dir);
        const sh=.67+.60*sin(t*PI);
        const len=H*rng(.088,.22)*sh,height=len*rng(.45,1.37);
        const root=main(t);
        let near=v(l*len*.43,height*.27,r*len*.41).add(root);
        let mid=v(l*len*.77,height*.68,r*len*.71).add(root);
        const top=v(l*len,height,r*len).add(root);
        const w=rad*.32*sh*(1.1-t*.6);
        cylinder([root,near,mid,top],[w,w*.78,w*.45,.003],j%4!==0,fine?5:4,.81);
        for(let n=0;n<(fine?3:2);n++){
          const p=n===0?near:n===1?mid:top;
          let side=dir+(n===0?-1:1)*rng(.37,1.18);
          const L=len*rng(.89,1.72),e=cos(side),f=sin(side);
          const A=v(e*L*.71,L*rng(.3,.94),f*L*.71);
          const pos=p.clone().addScaledVector(A,.456);
          let B=v(-f*L*.74,L*.61,e*L*.74);
          const N=v(l*.3,.81,r*.3);
          card(pos,A,B,twigUV,N,.79,1.15);
          if(fine){
            B=v(-e*L*.7,L*.8,-f*L*.7);
            card(pos,A,B,twigUV,N,.80,1.03);
            if(n===0&&t<.79){
              const pt=p.clone().addScaledVector(A,.43);
              cylinder([p,pt],[w*.35,.0035],true,4,.79);
            }
          }
        }
      }
    }
  }
  function distant(x,z,h,bir){
    const y=heightAt(x,z),base=bir?4:0;
    const width=h*(bir?rng(.33,.47):rng(.28,.41));
    const color=rng(.63,.93);
    const dir=Math.atan2(-x,z-4)+rng(-.13,.13);
    // Facings point toward the clearing. A second plane is only needed
    // where a walking visitor can approach the silhouette from the side.
    const n=hypot(x,z-4)<21?2:1;
    for(let j=0;j<n;j++){
      const a=dir+j*PI*.45;
      const t=base+floor(rand()*(bir?2:4));
      let uv=[t*256+3,515,250,1018];
      if(rand()<.5)uv=[uv[0]+uv[2],uv[1],-uv[2],uv[3]];
      card(v(x,y+h*.455,z),v(cos(a)*width,0,sin(a)*width),v(.1,h,0),uv,v(.16*sin(a),.94,-.16*cos(a)),color*.95,color);
    }
    if(hypot(x,z)<29)rootShadow(x,z,width*.4,.35,6);
  }
  function shrub(x,z,h,show=false){
    const y=heightAt(x,z);
    rootShadow(x,z,h*.44,.25);
    const count=show?13:7;
    for(let i=0;i<count;i++){
      let a=tau*rand(),px=cos(a),pz=sin(a),l=h*rng(.30,1.11);
      const p=v(x+rng(-.12,.12)*h,y-.05,z+rng(-.12,.12)*h);
      const s=rng(.12,.63)*h;
      const begin=p.clone().add(v(px*s*.41,l*.42,pz*s*.39));
      const mid=begin.clone().add(v(px*s*.37+rng(-.051,.051),l*.32,pz*s*.41));
      const end=mid.clone().add(v(px*s*.22,l*.26,pz*s*.2+rng(-.042,.042)));
      cylinder([p,begin,mid,end],[.011,.007,.004,.001],true,show?5:3,show?1.87:.93);
      for(let k=0;k<(show?4:2);k++){
        const j=a+(k%2?1:-1)*rng(.6,2);
        const d=l*rng(.15,.34),cx=cos(j),cz=sin(j);
        const start=(k%2?begin:mid);
        const joint=start.clone().add(v(d*cx,.52*d,d*cz));
        const tip=joint.clone().add(v(.36*d*cx,d*.86,d*.27*cz));
        cylinder([start,joint,tip],[.004,.0029,.00062],true,3,show?1.81:.98);
      }
    }
  }
  // Keep the village view open. The rear tree line follows a snow path
  // which bends round a group of birches and vanishes into the deeper stand.
  const pathX=z=>z<=12?0:3.5*(1-cos((z-12)*.22))*.5+1.6*sin((z-12)*.31);
  const allowed=(x,z)=>{
    const a=abs(x);
    if(x*x+z*z>44.85*44.85||z< -12||a<7.08&&z<10.23)return false;
    if(z<0&&(a<7.8-z*1.43||rand()<.46))return false;
    if(z>=10&&z<35&&abs(x-pathX(z))<2.1+rand()*.82)return false;
    return true;
  };
  const trees=[];
  const tallStand=[],treeLightRoots=[];
  const plant=(x,z,h,white,detail)=>{
    const lane=3.14*sm(12.4,18.55,z)*(1-sm(21,26,z));
    if(z>7.0&&z<24&&abs(x-lane)<3.32){
     // An open flight line through the grove. Saplings stay below the lens.
     if(abs(x-lane)<2.31||h<3.6)return;
     h*=.52;white=false;
    }
    treeLightRoots.push([x,z,h,white]);
    crowns=leafs[z>abs(x)*.72?1:x<0?0:2];
    trees.push([x,z]);
    if(detail===0&&z>7&&abs(x)<29){
       tallStand.push([x,z,h,white]);
    }else if(detail===0)distant(x,z,h,white);
    else (white?birch:fir)(x,z,h,detail===2);
  };
  const seeds=[
    [-8.38,.91,10.4,0],[-7.45,4.9,8.6,1],[-8.52,8.41,7.4,0],
    [-6.15,11.45,11.3,0],[-3.48,11.66,7.7,1],[-2.5,15.96,10.6,0],
    [3.75,11.17,9.2,0],[6.61,10.86,10.8,1],[8.1,7.42,13.55,0],
    [7.7,3.01,7.8,1],[9.85,.42,12.6,0],[11.67,-1.7,6.9,0],[-12.71,-2,7.8,1]
  ];
  for(const t of seeds)plant(...t,2);
  for(let i=0;i<650;i++){
    let x=rng(-19,19),z=rng(-4.7,20);
    let near=hypot(x,z-4),white=rand()<.37;
    if(near>16.9||!allowed(x,z)||trees.some(([a,b])=>(a-x)**2+(b-z)**2<6.25))continue;
    const h=white?rng(5.8,12.8):rng(4,14);
    plant(x,z,h,white,1);
  }
  for(let i=0;i<1610;i++){
    const x=rng(-45,45),z=rng(-13,45);
    const d=hypot(x,z-4);
    if(d<14.5||!allowed(x,z))continue;
    const density=1.38+.45*abs(sin(x*.38+z*.32))+(d>34?.54:0);
    if(trees.some(([a,b])=>(a-x)**2+(b-z)**2<density*density))continue;
    const white=rand()<.31+.19*sin(.41*x)*cos(.30*z);
    const h=(white?rng(7.0,13.7):rng(6.1,15.8))*(.92+.13*cos(z*.37));
    plant(x,z,h,white,0);
  }
  // Mature woodland on the approach to the lookout. Use full 3-D crowns
  // on either side of the natural break between the firs.
  for(let i=0;i<1880;i++){
    const x=rng(-28,28),z=rng(8,69);
    if(z<11&&abs(x)<7.15)continue;
    const d=hypot(x,z-4), lane=z<35?pathX(z):pathX(35)+.75*sin((z-35)*.25);
    if(abs(x-lane)<(z>23?1.05:2.25)+rng(-.16,.34))continue;
    let distance=rng(1.5,2.46);
    if(trees.some(([a,b])=>(a-x)**2+(b-z)**2<distance*distance))continue;
    const white=rand()<.18;
    let h=rng(6.3,15.5)*(.95+.13*cos(z*.34+x*.23));
    if(d<16.5)h*=.53;
    plant(x,z,h,white,0);
  }
  // Younger, short trees in light gaps break up the straight tree line.
  for(let i=0;i<45;i++){
    const x=rng(-15,15),z=rng(2,23);
    if(!allowed(x,z)||trees.some(([a,b])=>(a-x)**2+(b-z)**2<1.67))continue;
    plant(x,z,rng(1.65,4.8),false,1);
  }
  crowns=leafs[0];
  for(let i=0;i<38;i++){
    const x=rng(-12,12),z=rng(.35,18);
    if(!allowed(x,z))continue;
    shrub(x,z,rng(.39,1.14));
  }
  // The observation deck overhangs a very steep slope. Only upper crowns
  // are visible here; their bases can extend well below the viewing angle.
  // Use a separate batch so the downhill stands cull on the return walk.
  const edgeTrees=batch();
  crowns=edgeTrees;
  // The highest ranks blend into the existing tree line. Parallax
  // increases down the cliff; foreground crowns sit well below the roofs.
  const ranks=[
    [-38,.139,8.4,1.39],[-36,.143,8.8,1.43],[-34,.151,9.1,1.43],
    [-31,.155,9.5,1.48],[-28,.164,9.8,1.59],[-25,.180,10.5,1.54],
    [-22,.201,11.2,1.67],[-19,.224,11.3,1.62],[-16,.246,12.5,1.91],
    [-14,.293,13.6,1.98],[-12,.402,15.4,2.12],[-10,.594,15.8,2.31]
  ];
  for(const [z0,slope,size0,spacing] of ranks){
    const edge=min(27,Math.sqrt(44.9**2-(z0-.62)**2));
    const deep=min(1,max(0,(-z0-12)/26));
    for(let xx=-edge+rand();xx<edge;xx+=rng(.70,1.19)*spacing){
      const x=xx,z=z0+rng(-.56,.56),d=hypot(z-3.1,x*.91);
      const wave=.21*sin(.85*x+z*.56)+.095*sin(2.7*x+.14*z);
      const roofline=.019*max(0,min(1,.48+2.7*x/d+.18*sin(10*x/d)));
      const sideDist=max(0,min(1,(abs(x/d)-.46)*3.5));
      const tilt=slope+.325+roofline*deep-sideDist*max(0,slope-.151)*.86;
      const top=1.60-tilt*d+wave+rng(-.44,.30);
      const height=min(rng(.81,1.21)*size0,max(.8,top-heightAt(x,z)+1));
      const dir=Math.atan2(-x,z-3.1)+rng(-.24,.24);
      const width=height*rng(.29,.46),tone=(.49+.21*deep)*rng(.52,1.18);
      trees.push([x,z]);
      // Atlas tips are padded by 1.5 percent. Keep the line of the crowns
      // just below the lowest cabins viewed from the original camera.
      const sheets=z0>=-19?2:1;
      for(let j=0;j<sheets;j++){
        const a=dir+(j-.5*(sheets-1))*.98,idx=floor(rand()*4),size=height*(1-j*.063);
        const uv=rand()<.5?[idx*256+3,515,250,1018]:[idx*256+253,515,-250,1018];
        const dark=[.29*tone,.37*tone,.43*tone],pale=[.64*tone,.81*tone,.99*tone];
        const center=v(x,top-height*.483-j*.035,z);
        card(center,v(cos(a)*width,0,sin(a)*width),v(rng(-.38,.38),size,rng(-.31,.31)),uv,v(.06,.86,.21),dark,pale);
      }
    }
  }
  // At oblique views, overlap the high line around both shoulders
  // of the ridge, without raising it above the settlement.
  for(let side of [-1,1])for(let r of [22,26,31]){
    for(let a=.66;a<1.21;a+=rng(.032,.057)){
      const x=side*sin(a)*r,z=3.1-cos(a)*r;
      if(z>-10||abs(x)>27)continue;
      const y=1.6-r*rng(.242,.333)+.19*sin(a*16);
      const h=min(rng(7.1,10.45),max(.8,y-heightAt(x,z)+.5)),w=h*rng(.33,.47);
      card(v(x,y-h*.484,z),v(w*cos(a),0,w*side*sin(a)),v(rng(-.24,.24),h,0),
           [floor(rand()*4)*256+3,515,250,1018],v(0,.83,.2),
           [.22,.27,.33],[.38,.49,.63]);
      trees.push([x,z]);
    }
  }
  item(edgeTrees,'Downhill spruce canopy',foliageMat);
  item(trunks,'Frosted birches and spruce trunks',trunkMat);
  leafs.forEach((b,i)=>item(b,['Spruce • west','Spruce • trail','Spruce • east'][i],foliageMat));
  item(shadows,'Understory contact shadows',shadowMat,true);

  // A few well resolved, three-dimensional prototypes share their buffers.
  // Each tree has independent yaw, profile, height and colour variation.
  let originalTrunks=trunks,originalCrowns=crowns;
  const types=Array.from({length:10},()=>[]);
  for(let [x,z,h,white] of tallStand){
    const kind=white&&rand()<.21?8+floor(rand()*2):floor(rand()*8);
    const scale=h/10,wide=scale*rng(1.07,1.55);
    const obj=new T.Object3D();obj.position.set(x,heightAt(x,z)-.06,z);
    obj.rotation.y=rand()*tau;obj.scale.set(wide,scale,wide);obj.updateMatrix();
    types[kind].push([obj.matrix,rng(.78,1.28)]);
  }
  for(let n=0;n<types.length;n++){
    let rows=types[n];
    if(!rows.length)continue;
    crowns=batch();trunks=batch();
    if(n>=8)birch(0,0,10,false);else fir(0,0,10,false);
    for(const [b,mat] of [[crowns,foliageMat],[trunks,trunkMat]]){
      const g=new T.BufferGeometry();
      for(let [key,arr,size] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.rgb,3]])
        g.setAttribute(key,new T.Float32BufferAttribute(arr,size));
      g.setIndex(b.i);g.translate(0,-heightAt(0,0),0);g.computeBoundingSphere();
      let f=new T.InstancedMesh(g,mat,rows.length);f.name='Alpine approach '+n;
      rows.forEach(([matrix,tint],i)=>{f.setMatrixAt(i,matrix);f.setColorAt(i,new T.Color(tint,tint,tint))});
      f.computeBoundingSphere();group.add(f)
    }
  }
  trunks=originalTrunks;crowns=originalCrowns;
  group.userData.treeCount=trees.length;
  bakeTreeLight(treeLightRoots,foliage,terrain);
  scene.add(group);
  return group;
}

/* Bake winter canopy transmission once from the same tree atlas and root
   locations that drive the geometry. Red is occlusion under crowns. Green
   and blue are the low and high sun projections, not screen-space decals. */
function bakeTreeLight(anchors,foliage,terrain) {
 const meter=touch?14:22, span=96, size=meter*span, startX=-48, startZ=-32;
 const surface=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a;};
 const baked=surface(size,size),ctx=baked.getContext('2d',{alpha:false});
 ctx.fillStyle='#000';ctx.fillRect(0,0,size,size);
 // Precompute the soft contact function. It is tighter against the trunks
 // but still extends to the shade under the outer tips of the canopy.
 const root=surface(256,256),r=root.getContext('2d'),grad=r.createRadialGradient(128,128,0,128,128,128);
 for(const [s,opacity] of [[0,1],[.045,.94],[.098,.78],[.20,.6],[.34,.41],[.57,.22],[.79,.067],[1,0]])
     grad.addColorStop(s,'rgba(255,0,0,'+opacity+')');
 r.fillStyle=grad;r.fillRect(0,0,256,256);
 const sheets=['#00ff00','#0000ff'].map(col=>Array.from({length:6},(_,i)=>{
   const sprite=surface(144,500),b=sprite.getContext('2d');
   b.imageSmoothingQuality='high';
   b.drawImage(foliage,256*i+2,514,252,1019,4,3,136,493);
   b.lineCap='round';b.lineWidth=i<4?2.3:1.65;
   b.beginPath();b.moveTo(72,493);b.lineTo(72,363);b.stroke();
   b.globalCompositeOperation='source-in';b.fillStyle=col;b.fillRect(0,0,144,500);
   const mask=surface(144,500),c=mask.getContext('2d');
   c.filter='blur(1.45px)';c.drawImage(sprite,0,0);
   c.filter='none';c.globalAlpha=.36;c.drawImage(sprite,0,0);
   return mask;
 }));
 ctx.globalCompositeOperation='screen';
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
 for(const [x,z,h,white] of anchors){
   if(x<-65||x>49||z<-30||z>66||h<=.1)continue;
   let noise=Math.sin(x*223.79+z*145.7)*1317.39;
   noise-=Math.floor(noise);
   const px=(x-startX)*meter,pz=(z-startZ)*meter;
   const radius=meter*Math.max(.67,h*(white?.206:.284)*(.92+.18*noise));
   const id=(white?4:0)+Math.floor(noise*(white?2:4));
   ctx.setTransform(1,0,0,1,px,pz);
   ctx.globalAlpha=white?.77:.98;ctx.drawImage(root,-radius,-radius*.934,2*radius,1.868*radius);
   // A few degrees of crown lean with the trunks anchored at ground level.
   for(let k=0;k<2;k++) {
     const angle=(k?.467:.635)+(noise-.5)*.063;
     const length=h*meter*(k?2.03:2.74)*(.945+.11*noise);
     const width=h*meter*(white?.42:.344)*(.88+.24*noise);
     ctx.setTransform(1,0,0,1,px,pz);
     ctx.rotate(angle+Math.PI*.5);
     if(noise<.5)ctx.scale(-1,1);
     const spr=sheets[k][id];
     ctx.globalAlpha=white?.54:.79;ctx.drawImage(spr,-width*.5,-length*.979,width,length);
   }
 }
 ctx.resetTransform();ctx.globalAlpha=1;
 const tex=new T.CanvasTexture(baked);tex.flipY=false;tex.generateMipmaps=true;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
 const mat=terrain.material,original=mat.onBeforeCompile;
 mat.onBeforeCompile=function(shader,renderer){
   original.call(this,shader,renderer);
   shader.uniforms.forestOcclusion={value:tex};
   shader.fragmentShader='uniform sampler2D forestOcclusion;\n'+shader.fragmentShader.replace('float grain=(dustTex.b-',`
     vec2 canopyUV=(P-vec2(-48.,-32.))/96.;
     float fadeMap=1.-smoothstep(.445,.5,max(abs(canopyUV.x-.5),abs(canopyUV.y-.5)));
     vec3 forest=texture2D(forestOcclusion,canopyUV,.45).rgb;
     vec3 penumbra=texture2D(forestOcclusion,canopyUV,2.33).rgb;
     forest=mix(forest,penumbra,vec3(.17,.38,.29))*fadeMap;
     float inside=smoothstep(1.67,6.48,length(vec2(P.x,(P.y-3.)*.83)));
     float overhead=smoothstep(3.8,12.,cameraPosition.y);
     float beam=mix(forest.g,forest.b,smoothstep(.39,.96,sun));
     float coverage=beam*(.43+.48*sun)*(1.-.87*cloud)*(1.-.87*night);
     coverage*=mix(.19+.81*inside,1.,overhead);
     snowC=mix(snowC,groundShade*vec3(.864,.887,.965),coverage);
     snowC*=1.-vec3(.365,.342,.287)*forest.r*(1.-.21*cloud);
     float grain=(dustTex.b-`);
 };
 mat.needsUpdate=true;
}
