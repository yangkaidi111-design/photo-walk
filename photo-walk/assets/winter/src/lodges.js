// Winter timber houses. All geometry is merged in village coordinates.
// Local +Z is the gable with the front door. Return flue outlets in world space.
function buildLodges(village,plots){
 const {sin,cos,abs,max,min,sqrt,PI}=Math;
 const outlets=[],shades=new Map();
 let X,Y,Z,ca,sa,seed;
 function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
 const pick=a=>a[Math.min(a.length-1,Math.floor(random()*a.length))];
 const at=(x,y,z)=>[X+x*ca+z*sa,Y+y,Z+z*ca-x*sa];
 function col(hex){
   if(typeof hex!=='number')return hex;
   if(!shades.has(hex))shades.set(hex,new T.Color(hex).toArray());
   return shades.get(hex)
 }
 function dim(hex,f){const v=col(hex);return [v[0]*f,v[1]*f,v[2]*f]}
 function batch(name,mat,cast=true){return {name,mat,cast,p:[],c:[],uv:[],i:[]}}
 // Surface relief is modelled; the repeating textures carry only fine grain.
 function grain(boards){
   let n=512,pix=new Uint8Array(n*n*4),state=4169;
   function rnd(){state=(Math.imul(1103515245,state)+12345)>>>0;return state/4294967296}
   const field=new Float32Array(n*n);
   for(let i=0;i<n*n;i++)field[i]=rnd()-.5;
   function noise(x,y){
     const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
     const r=(x,y)=>field[(x&511)+((y&511)<<9)];
     return ((1-u)*r(a,b)+u*r(a+1,b))*(1-v)+((1-u)*r(a,b+1)+u*r(a+1,b+1))*v
   }
   for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
     const h=boards?y+4.5*sin(x*PI/256+1.3*sin(y*PI/128))+1.5*sin((x+y)*PI/64):y;
     const f=boards?211+46*noise(x/32,h*.5)+34*noise(x/8,h)+25*noise(x/128,h/4)+24*field[i/4]:
       244+11*noise(x/8,y/8)+8*noise(x/2,y/2)+9*field[i/4];
     pix[i]=pix[i+1]=pix[i+2]=min(255,f);pix[i+3]=255;
   }
   const tex=new T.DataTexture(pix,n,n,T.RGBAFormat);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;return tex;
 }
 const wood=batch('Hand-hewn larch',new T.MeshLambertMaterial({map:grain(true),vertexColors:true}));
 const snow=batch('Wind-packed snow',new T.MeshStandardMaterial({map:grain(false),vertexColors:true,roughness:.82,metalness:0}));
 const iron=batch('Flues and fittings',new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.22}));
 // Seeded curtains, a darker reveal and the reflection of a cold horizon.
 function glazing(){
   const n=128,d=new Uint8Array(2*n*n*4);
   for(let y=0,j=0;y<n;y++)for(let x=0;x<2*n;x++,j+=4){
     const a=((x%n)+.5)/n,b=(y+.5)/n,t=a-.5,h=b-.5;
     const lit=x>=n,curtain=sin(96*a+sin(32*a)-.52*b)*.07;
     const fog=exp4(abs(t)*2)*.45+exp4(abs(h)*2)*.34;
     const skyline=.45+.11*sin(9*a)+.036*sin(a*63)+.047*sin(a*107)+.039*sin(a*48);
     let L=lit?.65+.36*Math.exp(-9*((t-.12)**2+(.11-h)**2))+curtain-.61*fog:
       .63+.74*h+.18*(b>skyline?1:0)+.044*sin(a*64)-.46*fog;
     d[j]=255*min(1,max(.12,L));d[j+1]=255*min(1,max(.11,L*(lit?.89+.18*b:1.09)));
     d[j+2]=255*min(1,max(.08,L*(lit?.78+.19*b:1.18)));d[j+3]=255
   }
   function exp4(x){return x*x*x*x}
   const tex=new T.DataTexture(d,n*2,n,T.RGBAFormat);
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
   tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
 }
 const glass=batch('Window light',new T.MeshBasicMaterial({vertexColors:true,map:glazing(),toneMapped:false}),false);
 const frost=batch('Icicles',new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.03}),false);
 function vertex(g,p,c,axis=0){
   const [x,y,z]=p,i=g.p.length/3;
   g.p.push(...at(x,y,z));g.c.push(...col(c));
   if(g===snow)g.uv.push((x+X)*.27,(z+Z+y*.44)*.27);
   else if(g===wood)g.uv.push((axis===2?y:axis?z:x)*.32+X,(axis===2?x+.7*z:y+.05*z)*1.13+Z);
   return i
 }
 function face(g,c,a,b,d,e,axis=0){
   const i=vertex(g,a,c,axis);vertex(g,b,c,axis);vertex(g,d,c,axis);
   g.i.push(i,i+1,i+2);
   if(e){vertex(g,e,c,axis);g.i.push(i,i+2,i+3)}
 }
 // Solid dimensions, centred on x,z, y from bottom to top.
 function block(g,c,x,y,z,w,h,d,open=false){
   const l=x-w*.5,r=x+w*.5,b=z-d*.5,f=z+d*.5,t=y+h;
   const a=[l,y,b],j=[r,y,b],k=[r,y,f],m=[l,y,f],A=[l,t,b],J=[r,t,b],K=[r,t,f],M=[l,t,f];
   face(g,c,m,k,K,M);face(g,c,j,a,A,J);
   face(g,c,k,j,J,K,1);face(g,c,a,m,M,A,1);
   face(g,c,A,M,K,J);if(!open)face(g,dim(c,.62),a,j,k,m);
 }
 // Round cut logs interlock at all four corners. The inner halves are hidden.
 function log(x,y,z,r,len,axis,c,ends){
   const seg=5,base=wood.p.length/3;
   for(let i=0;i<=seg;i++){
     const a=PI*(i/seg-.5),s=r*sin(a),t=r*cos(a)*.87;
     const tone=dim(c,.46+.58*cos(a)+.098*sin(a));
     for(let j of [-1,1]){
       const run=j*len;
       vertex(wood,[x+axis[0]*run+axis[1]*t,y+s,z-axis[1]*run+axis[0]*t],tone,axis[1]?1:0)
     }
     if(i){let p=base+(i-1)*2;wood.i.push(p,p+1,p+3,p,p+3,p+2)}
   }
   if(ends)for(let j=0;j<2;j++){
     const cut=dim(c,1.56);
     const center=vertex(wood,[x+axis[0]*(j?len:-len),y,z-axis[1]*(j?len:-len)],cut);
     for(let i=0;i<seg;i++){
       let p=base+2*i+j;
       if(j)wood.i.push(center,p+2,p);else wood.i.push(center,p,p+2)
     }
   }
 }
 function house(o){
   const small=!!o.small,w=o.w/2,d=o.d/2;
   X=o.x;Y=o.y||0;Z=o.z;ca=cos(o.a||0);sa=sin(o.a||0);
   seed=(Math.imul(3234929,Math.round((X+757.18)*73))^Math.imul(661231,Math.round((Z-223)*57))^Math.imul(o.id|0,1939147))>>>0;
   const eave=small?1.94+.32*random():2.52+.37*random();
   const rise=small?1.37+.66*random():min(3.12,max(2.28,w*(.45+.38*random())));
   const ridge=eave+rise,span=w+.34+.18*random(),length=d+.39+.19*random();
   const slope=rise/span,roof=x=>ridge-slope*abs(x);
   const timber=pick([0x714436,0x744f39,0x633f2e,0x714a34,0x603e35,0x634938,0x896547,0x503831]);
   const beam=dim(timber,.54),fascia=pick([0x58352b,0x624537,0x492f26,0x885442,0x423234]);
   const trim=pick([0x90705b,0x80614b,0x51606b,0xa08b70,0x68544a,0xa39479,0x754035]);
   const depth=small?.15+.18*random():.19+.22*random();
   const cap=dim(0xe3e8f3,.906+.105*random());
   // Core, stacked wall logs and vertically clad gables.
   const top=roof(w)-.06;
   // Wind-drifted snow banks fade into the surrounding ground. Consecutive
   // walls share corner heights; the open doorway retains a narrow tread.
   const phase=13.3*sin(X*71.23+Z*19.4),steps=small?5:11;
   const stretch=small?.69:1;
   const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
   for(let faceID=0;faceID<4;faceID++){
     const angle=faceID*PI/2,bx=Math.cos(angle),bz=Math.sin(angle);
     for(let j=0;j<4;j++){
       const band=[.018,.24,.63,1.02][j]*stretch;
       for(let i=0;i<=steps;i++){
         const s=i/steps*2-1;
         const hface=faceID%2?d:w,reach=faceID%2?w:d;
         const px=bx*s*hface+bz*reach,pz=bz*-s*hface+bx*reach;
         const openness=faceID===0?.22+.78*smooth((abs(px)-.4)/1.24):1;
         const rim=.39+.09*sin(px*1.22+pz*1.09+phase)+.09*cos(px*2.45-.65*pz+phase)+.058*sin(pz*2.76+phase);
         const width=band*(.85+.19*sin(px*1.13+pz*.71+phase)+.13*cos(pz*3+px*2));
         const x=bx*s*(hface+width)+bz*(reach+width),z=-bz*s*(hface+width)+bx*(reach+width);
         const [wx,,wz]=at(x,0,z);
         const slopeY=typeof fieldHeight==='function'?fieldHeight(wx,wz)-Y:0;
         const y=slopeY+(j===3?-.19:openness*stretch*rim*[.79,.95,.35,0][j]-.009*j);
         const tone=[.34,.65,.82,.91][j];
         const p=vertex(snow,[x,y,z],dim(cap,tone));
         if(i&&j){const h=steps+1;snow.i.push(p-h-1,p-1,p,p-h-1,p,p-h)}
       }
     }
   }
   block(wood,beam,0,-3.42,0,2*w,top+3.42,2*d,true);
   for(const s of [-1,1]){
     const n=small?7:Math.ceil(top/.235),pitch=top/n;
     for(let j=0;j<n;j++){
       const h=(j+.5)*pitch;
       log(0,h,d*s,pitch*.532,w+.18+.065*random(),[s,0],dim(timber,(.73+.53*random())*(.65+.35*sin(PI*(j+.37)/n))),!small);
       log(w*s,h-.076,0,pitch*.55,d+.19+.072*random(),[0,s],dim(timber,(.78+.54*random())*(.67+.33*sin(PI*(j+.53)/n))),!small);
     }
     for(let j of [-1,1]){
       block(wood,beam,(w+.081)*j,-.18,s*(d+.086),.167,top+.1,.17,true)
     }
     const nBoards=small?6:16;
     for(let j=0;j<nBoards;j++){
       const l=-w+2*w*j/nBoards,r=l+2*w/nBoards;
       face(wood,dim(timber,.63+.38*random()),[s*l,top-.005,s*d],[s*r,top-.005,s*d],[s*r,roof(r),s*d],[s*l,roof(l),s*d],2);
     }
     block(wood,beam,0,top-.13,s*d,w*2+.36,.18,.22);
     // Exposed purlins carry the roof beyond the end wall.
     for(const x of (small?[0]:[-.82,-.41,0,.41,.82])){
       const xx=x*w;
       block(wood,dim(fascia,.71+.31*random()),xx,roof(xx)-.24,s*(d+.25),.185,.198,.63);
     }
     const outer=s*span;
     face(wood,beam,[0,ridge,-length],[outer,eave,-length],[outer,eave,length],[0,ridge,length]);
     face(wood,beam,[0,ridge,length],[outer,eave,length],[outer,eave,-length],[0,ridge,-length]);
     block(wood,fascia,outer-s*.058,eave-.13,0,.134,.184,length*2);
     for(let j of [-1,1]){
       let a=[0,ridge-.147,j*length],b=[outer,eave-.147,j*length],c=[outer,eave+.047,j*length],f=[0,ridge+.047,j*length];
       if(j*s>0)face(wood,fascia,a,b,c,f);else face(wood,fascia,f,c,b,a)
     }
   }
   // Snow forms an uninterrupted rounded ridge, drifts and turned eaves.
   const n=small?5:10,m=small?8:18;
   const sect=2*n+5,rows=m+5,start=snow.p.length/3;
   const wave=random()*9.1,lee=random()-.5;
   const blown=sin(phase+wave);
   const bankRidge=length*.54*blown;
   function bank(x,z){
     return depth+.084*Math.exp(-((z-bankRidge)**2)/2.6)*(.7+.3*x/span)+.051*sin(wave+z*.84+x*.21)+.034*cos(wave+z*.38-x*1.73)+.021*sin(z*2.79+x*.62+wave)+.094*lee*x/span+.096*Math.exp(-((x+.32*lee)**2)/.52);
   }
   for(let j=-2;j<=m+2;j++){
     const l=max(0,abs(j-m*.5)-m*.5);
     for(let i=-n-2;i<=n+2;i++){
       const k=max(0,abs(i)-n),f=max(k,l);
       let x=span*min(n,abs(i))/n*Math.sign(i),z=(max(0,min(j,m))*2/m-1)*length;
       if(k)x+=Math.sign(i)*(.092+.046*sin(z*4.2+wave)+.052*random()-(k===2?.057:0));
       if(l)z+=Math.sign(z)*(.089+.046*cos(x*4.11+wave)+.061*random()-(l===2?.061:0));
       let a=bank(x,z),y=roof(x)+a+.028*(random()-.5);
       if(!i)y-=.042;
       if(abs(i)===n-1)y-=.025+.023*sin(wave+z*1.7);
       if(f===1)y-=.059+.10*a;
       if(f===2)y=roof(x)-.026-.045*random();
       const tone=(f===2?.54:f===1?.86:1)*(.969+.048*random());
       let t=vertex(snow,[x,y,z],dim(cap,tone));
       if(j> -2&&i> -n-2)snow.i.push(t-sect-1,t-1,t,t-sect-1,t,t-sect)
     }
   }
   // Each side has its own window rhythm. A little amber light filters
   // through a few panes, interrupted by the timber mullions.
   const hearth=random()<.59;
   function windowAt(s,side,u,y,width,height,lit){
     const offset=side?w:d;
     function part(g,c,v,h,b,H,t,z){
       const xx=(u+v)*s,zz=(offset+z)*s;
       if(side)block(g,c,zz,h,xx,t,H,b);else block(g,c,xx,h,zz,b,H,t);
     }
     part(wood,beam,0,y-.09,width+.22,height+.19,.14,.115);
     part(wood,trim,0,y-.054,width+.115,height+.108,.08,.19);
     const tint=lit?pick([0xf2bd77,0xe99851,0xffce89,0xd68c4b,0xf8b15f]):pick([0x384355,0x253040,0x242330,0x39414c]);
     const pane=(a,b)=>{
       const x=s*(u+a*width),z=s*(offset+.235);
       return side?[z,y+b*height,x]:[x,y+b*height,z]
     };
     const m=glass.p.length/3,offsetU=lit?.5:0;
     const hue=lit?dim(tint,.91):dim(tint,1.44);
     for(let [a,b] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
       vertex(glass,pane(a,b),hue);
       glass.uv.push(offsetU+.25+.48*a,.018+.964*b)
     }
     if(side)glass.i.push(m,m+2,m+1,m,m+3,m+2);
     else glass.i.push(m,m+1,m+2,m,m+2,m+3);
     part(wood,beam,0,y,.043,height,.053,.26);
     part(wood,beam,0,y+height*(.46+.19*abs(sin(phase))),width,.041,.052,.26);
     part(snow,cap,0,y-.055,width+.22,.064,.18,.257);
   }
   for(const s of [-1,1]){
     if(!small){
       const cnt=d>6?3:2;
       for(let j=0;j<cnt;j++)windowAt(s,true,(j-(cnt-1)*.5)*d*1.26/cnt,.86,.94+random()*.33,1.03,hearth&&random()<.43);
       if(random()<.72){
         if(w>3.82&&abs(sin(phase))>.69){
           for(const off of [-.52,.52])windowAt(s,false,off,top+.25,.71,.72,hearth&&random()<.27)
         }else windowAt(s,false,0,top+.26,.76,.78,hearth&&random()<.34);
       }
       for(let j of [-1,1])windowAt(s,false,w*.56*j,.88,1.12,1.04,hearth&&random()<.62);
     }else if(s===1&&random()<.66)windowAt(s,false,-.56*w,.93,.66,.62,false);
   }
   block(wood,beam,0,-.12,d+.112,1.27,2.38,.19);
   block(wood,dim(timber,.91),0,.01,d+.211,1.06,2.13,.06);
   block(iron,0x614d3c,.36,1.04,d+.272,.083,.091,.12);
   for(let j of [.24,1.81])block(wood,beam,0,j,d+.24,1.07,.117,.048);
   block(wood,fascia,0,-.275,d+.46,1.49,.458,.76);
   block(snow,cap,0,.18,d+.52,1.53,.069,.72);
   if(!small&&random()<.68){
     const porch=.96+.74*abs(sin(phase));
     for(let s of [-1,1])block(wood,fascia,s*(porch-.11),-.31,d+.995,.133,2.60,.137);
     block(wood,beam,0,2.26,d+.58,porch*2+.08,.16,1.22);
     block(snow,cap,0,2.416,d+.60,porch*2+.17,depth*.69,1.28);
   }
   if(!small){
     for(const s of [-1,1]){
       for(let j=0;j<6;j++){
         const z=(random()-.5)*length*1.9;
         for(let k=0;k<3;k++){
           const x=s*(span+.025),zz=z+.075*k,r=.014+.021*random(),h=eave+.014;
           const t=[x,h-.067-.34*random(),zz+.021];
           const a=[x-r,h,zz-r],b=[x+r,h,zz-r],c=[x,h,zz+r];
           face(frost,0xc7d6e9,a,b,t);face(frost,0xabbad3,b,c,t);face(frost,0xe4edf4,c,a,t);
         }
       }
     }
   }
   // Masonry stack, galvanized rim, soot-dark aperture. Footing reaches
   // through the snow and the timber sheathing on the sloping roof.
   if(!small||random()<.14){
     const x=(.19+random()*.34)*span*(random()<.5?-1:1),z=(random()-.5)*d*1.48;
     const floorY=roof(x)-.27,topY=roof(x)+depth+.86+.65*random(),r=.32+.16*random();
     const brick=pick([0x6e5346,0x514948,0x786056,0x674639]);
     // Occluded skylight and soot where the warm collar meets the snow.
     const [cx,,cz]=at(x,0,z);
     for(let i=start*3;i<(start+rows*sect)*3;i+=3){
       const dx=snow.p[i]-cx,dz=snow.p[i+2]-cz;
       const a=.47*Math.exp(-3.85*(dx*dx+dz*dz));
       snow.c[i]*=1.-a;snow.c[i+1]*=1.-a*.96;snow.c[i+2]*=1.-a*.78;
     }
     if(random()<.41){
       // Thin steel stove pipe with collars and a flared rain cap.
       const pipe=pick([0x64615c,0x737473,0x43444a,0x806d60]),q=r*.29;
       const ring=(radius,atY)=>[radius,atY];
       const profile=[ring(q,floorY),ring(q,topY-.27),ring(q*1.28,topY-.26),ring(q*1.21,topY-.21),
         ring(q,topY-.206),ring(q,topY+.036),ring(q*1.94,topY+.056),ring(q*.29,topY+.216)];
       const steps=9;
       for(let j=0;j<profile.length;j++){
         const [rad,h]=profile[j];
         for(let m=0;m<=steps;m++){
           const t=m*2*PI/steps;
           const k=vertex(iron,[x+rad*cos(t),h,z-rad*sin(t)],dim(pipe,j>=6?1.31:j===5?.33:1));
           if(m&&j)iron.i.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
         }
       }
     }else{
     block(iron,brick,x,floorY,z,r,topY-floorY,r,true);
     block(iron,0x514841,x,topY-.09,z,r+.115,.105,r+.115);
     block(snow,cap,x,topY+.014,z,r+.13,.076,r+.13);
     block(iron,0x343235,x,topY+.08,z,r*.72,.13,r*.72);
      }
     const p=at(x,topY+.223,z);outlets.push({x:p[0],y:p[1],z:p[2],id:o.id});
   }
 }
 for(const o of plots)house(o);
 for(const g of [wood,snow,iron,glass,frost]){
   if(!g.i.length){g.mat.map?.dispose();g.mat.dispose();continue}
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(g.c,3));
   if(g.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
   geo.setIndex(g.i);geo.computeVertexNormals();geo.computeBoundingSphere();
   const mesh=new T.Mesh(geo,g.mat);mesh.name=g.name;
   mesh.castShadow=g.cast;mesh.receiveShadow=g!==glass;
   village.add(mesh);
 }
 return outlets;
}
