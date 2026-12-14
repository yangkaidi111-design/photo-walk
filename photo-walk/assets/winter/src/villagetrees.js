// Alpine valley stands. All vertices are in metres. Independent random numbers
// keep the same trees and stance regardless of construction and replay order.
function buildVillageTrees(village,trees) {
  const T=THREE,group=new T.Group(),V=(x,y,z)=>new T.Vector3(x,y,z);
  group.name='Alpine · riverside spruce and rime birch';
  const mobile=typeof touch!=='undefined'&&touch;
  const {sin,cos,PI,max,min,abs,floor,pow}=Math;
  const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const palette={fir:new T.Color(0x554c48),ice:new T.Color(0xe2e8eb),white:new T.Color(0xbbb8b1),grey:new T.Color(0x625d5b)};
  // Reuse the detailed winter sprays when the lookout has already loaded.
  const shared=typeof wood!=='undefined'&&wood&&wood.getObjectByName('Spruce • trail');
  let seed=3148;
  const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const span=(a,b)=>a+(b-a)*r();
  function stroke(c,x,y,X,Y,w,color){
    c.beginPath();c.strokeStyle=color;c.lineWidth=w;c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function texture(c){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t;}
  function sprayTexture(){
    const c=surface(1024,512),g=c.getContext('2d');g.lineCap='round';
    for(let k=0;k<4;k++){
      g.save();g.translate(512*(k%2),256*floor(k/2));
      stroke(g,0,123,500,113,9,'#453831');
      for(let i=0;i<130;i++){
        let u=i/130,x=485*u,y=126-14*u,d=i%2?1:-1;
        let a=span(31,97)*(1-.5*u),b=d*span(21,103)*(1-.47*u);
        stroke(g,x,y,x+a,y+b,span(4,11),'#344441');
        for(let n=0;n<10;n++){
          const f=r(),xx=x+f*a,yy=y+f*b;
          stroke(g,xx,yy,xx+span(7,29),yy+d*span(-10,25),span(1,6),'#34413d');
          if(r()<.62)stroke(g,xx,yy-5,xx+span(4,16),yy-7+d*span(1,10),span(3,10),r()<.5?'#c7d5df':'#e2e9ed');
        }
      }
      g.restore();
    }
    return texture(c);
  }
  const foliage=shared?shared.material.map:sprayTexture();
  // Rime sits on an irregular forked skeleton. Preserve silhouette coverage
  // after alpha-testing mipmapped twigs in the low-detail belts.
  function twigTexture(){
    const a=surface(1024,512),c=a.getContext('2d');c.lineCap='round';
    for(let j=0;j<2;j++){
      c.save();c.translate(j*512,0);c.beginPath();c.rect(0,0,512,512);c.clip();
      function shoot(x,y,angle,length,width,layers){
        const drift=span(-.3,.3);
        for(let k=0;k<4;k++){
          angle+=span(-.135,.135)+drift*.16;
          const X=x+cos(angle)*length*.25,Y=y+sin(angle)*length*.25;
          const w=width*(1-.132*k);
          stroke(c,x,y,X,Y,w,r()<.55?'#79716d':'#585655');
          if(r()<.89)stroke(c,x,y-.4*w,X,Y-.34*w,w*span(.41,.89),r()<.50?'#dadfe4':'#c7cdd4');
          if(layers>0&&k>0)shoot(X,Y,angle+(k%2?1:-1)*span(.29,.90),length*span(.41,.77),max(1.25,w*.61),layers-1);
          x=X;y=Y;
        }
      }
      for(let k=-1;k<=1;k++)shoot(4,254,span(-.07,.065)+k*.31,span(225,304),span(6.1,9.4),4);
      c.restore();
    }
    return texture(a);
  }
  const frost=twigTexture();
  const timber=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  function crown(map,alpha){
    const m=new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:alpha});
    m.alphaToCoverage=false;
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
    };
    return m;
  }
  const greens=crown(foliage,.258),twigs=crown(frost,.176);
  function batch(){return {p:[],n:[],uv:[],c:[],i:[]};}
  function add(b,p,n,s,t,color){
    b.p.push(p.x,p.y,p.z);b.n.push(n.x,n.y,n.z);b.uv.push(s,t);
    if(typeof color==='number')b.c.push(color,color,color);else b.c.push(color.r,color.g,color.b);
  }
  function stem(b,path,radius,base,sides=5,white=false){
    let i0=b.p.length/3,axis=V(1,0,0);
    for(let j=0;j<path.length;j++){
      const d=path[min(path.length-1,j+1)].clone().sub(path[max(0,j-1)]).normalize();
      const cross=d.clone().cross(axis).normalize();axis=cross.clone().cross(d).normalize();
      for(let k=0;k<sides;k++){
        let a=2*PI*k/sides;
        const n=axis.clone().multiplyScalar(cos(a)).addScaledVector(cross,sin(a));
        const p=path[j].clone().addScaledVector(n,radius[j]);
        let color=base.clone().multiplyScalar((.77+.23*min(1,j*.46))*span(.83,1.09));
        if(white&&r()<.24)color.multiplyScalar(.38);
        if(n.y>.22)color.lerp(palette.ice,min(.84,n.y*.92));
        add(b,p,n,0,0,color);
        if(j){
          let lo=i0+(j-1)*sides,other=(k+1)%sides;
          b.i.push(lo+k,lo+other,lo+k+sides,lo+other,lo+other+sides,lo+k+sides);
        }
      }
    }
  }
  function spray(b,root,dir,axis,normal,tag,dip,value,pine,sections=1){
    const k=b.p.length/3;
    let u=tag%2*.5,v=floor(tag/2)*.5,w=.5,h=.5;
    if(pine&&shared){u=tag%2/3;v=floor(tag/2)/6;w=1/3;h=1/6;}
    if(!pine){v=0;h=1;}
    for(let j=0;j<=sections;j++){
      let f=j/sections,bulge=sin(f*PI),P=root.clone().addScaledVector(dir,f);P.y-=dip*bulge;
      for(let i=0;i<2;i++){
        const width=pine?.78+.35*bulge:.35+.68*f;
        const p=P.clone().addScaledVector(axis,width*(i-.5));
        add(b,p,normal,u+w*(.01+.98*f),1.-v-h*(.01+i*.98),value*(.66+.47*f));
      }
      if(j){const q=k+j*2;b.i.push(q-2,q,q-1,q,q+1,q-1);}
    }
  }
  function pineTree(b,f,near){
    const layers=near?17:9,base=span(.065,.19),diam=span(.094,.154),x=span(-.26,.23),z=span(-.23,.23),girth=span(1.64,2.09);
    const pos=t=>V(t*x+.038*sin(t*5),10*t,t*z);
    const radii=[],path=[];
    for(let i=0;i<=5;i++){let t=i===0?-.048:i/5;path.push(pos(t));radii.push(diam*max(.054,pow(1-t,.8)));}
    stem(b,path,radii,palette.fir,near?6:4);
    for(let j=0;j<layers;j++){
      const count=near?6:5,offset=span(0,2*PI);
      for(let l=0;l<count;l++){
        let t=base+(1-base)*(j+span(-.23,.81))/layers;
        const length=girth*min(1.1,pow(1-t,.68)*1.34)*span(.72,1.16);
        const a=offset+2*PI*(l+span(-.28,.28))/count,dx=cos(a),dz=sin(a);
        const p=pos(t),dir=V(length*dx,length*(span(-.34,-.07)+.35*t)+.26*t**6,length*dz);
        const variant=floor(r()*4),v=span(.81,1.13)*(.62+.53*t),size=length*span(.66,.95);
        let tilt=span(.43,.93);
        for(let side of near?[-1,1]:[(l%2?1:-1)]){
          const axis=V(-dz*side*cos(tilt),sin(tilt),dx*side*cos(tilt)).multiplyScalar(near?size:1.54*size);
          const n=V(.62*dx-.19*dz*side,.78,.62*dz+.19*dx*side).normalize();
          spray(f,p,dir,axis,n,variant,.143*length,v,true,near?2:1);
        }
      }
    }
  }
  function birchTree(b,f,near){
    const bend=span(.36,1.15),offset=span(0,2*PI),stems=near&&r()<.48?2:1;
    for(let q=0;q<stems;q++){
      let a=offset+q*PI,diam=span(.064,.114),H=q?span(7.3,9.6):9.65;
      let pos=t=>V(cos(a)*t*bend+.089*sin(9*t+.51*q),H*t,sin(a)*t*bend+.112*sin(6*t)-.07*q);
      const radii=[],path=[],segments=near?14:7;
      for(let i=0;i<=segments;i++){const t=i===0?-.047:i/segments;path.push(pos(t));radii.push(diam*max(.07,1.-t*.91));}
      stem(b,path,radii,palette.white,near?6:4,true);
      const limbs=near?17:11;
      for(let i=0;i<limbs;i++){
        let t=.19+.725*(i+r())/limbs,d=a+i*2.4+span(-.61,.61),x=cos(d),z=sin(d),p=pos(t);
        let l=span(1.09,2.07)*(.55+.55*sin(t*PI)),rise=span(.81,1.63)*l;
        let mid=p.clone().add(V(l*x*.40,rise*.24,l*z*.40)),end=p.clone().add(V(l*x*.76,rise*.64,l*z*.76));
        let w=diam*(1.-t*.51)*.43;
        stem(b,near?[p,mid,end]:[p,end],near?[w,w*.62,.009]:[w,.012],palette.grey,near?4:3);
        let count=near?3:2;
        for(let n=0;n<count;n++){
          let phase=d+(n%2?1:-1)*span(.28,1.33),dx=cos(phase),dz=sin(phase),size=l*span(.87,1.46);
          let axis=V(-dz*size*.75,size*.57,dx*size*.75);
          let dir=V(dx*size*.56,size*span(.58,.96),dz*size*.56);
          let root=n<2?mid:end;
          spray(f,root,dir,axis,V(dx*.44,.87,dz*.44).normalize(),floor(2*r()),-.098,span(.86,1.31),false,near?2:1);
        }
      }
    }
  }
  function instances(b,rows,material,label,cast){
    const g=new T.BufferGeometry();
    for(let [k,a,n] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    g.setIndex(b.i);g.computeBoundingSphere();
    const m=new T.InstancedMesh(g,material,rows.length);
    m.name=label;m.castShadow=cast;m.receiveShadow=true;
    rows.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color);});
    m.computeBoundingSphere();group.add(m);
  }
  const bins=Array.from({length:12},()=>[]);
  for(let i=0;i<trees.length;i++){
    const {x,y,z,h,pine}=trees[i];
    if(!Number.isFinite(x+y+z+h)||h<.2)continue;
    seed=(Math.imul(floor(x*113),73856093)^Math.imul(floor(z*131),19349663)^0x79af6e1d)>>>0;
    const near=abs(x)<(mobile?31:52)&&z>(mobile?-105:-117)&&z<42;
    const type=(pine?0:6)+(near?floor(r()*4):4+floor(r()*2));
    const obj=new T.Object3D();
    obj.position.set(x,y-.065,z);obj.rotation.y=r()*PI*2;
    const sy=h/(pine?10:10.35),sx=sy*span(.86,1.27);
    obj.scale.set(sx,sy,sx*span(.86,1.14));obj.updateMatrix();
    const tint=span(.74,1.24);
    bins[type].push([obj.matrix,new T.Color(tint,tint*span(.966,1.02),tint*span(.956,1.052))]);
  }
  bins.forEach((rows,k)=>{
    if(!rows.length)return;
    seed=0x56c389a+57893*k;
    let bark=batch(),crown=batch(),pine=k<6,near=k%6<4;
    if(pine)pineTree(bark,crown,near);else birchTree(bark,crown,near);
    const tag=(pine?'Spire spruce ':'White birch ')+k;
    instances(bark,rows,timber,tag+' bark',near);
    instances(crown,rows,pine?greens:twigs,tag+' crown',near);
  });
  village.add(group);return group;
}
