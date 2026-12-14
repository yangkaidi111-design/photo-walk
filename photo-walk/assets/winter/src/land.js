// Alpine • wind-settled snow. Triangular noise avoids axis-aligned patches
// both on the slope and in the small banks beside the walking trail.
const snowPerm=(()=>{
 const a=new Uint8Array(512);let seed=19227;
 for(let i=0;i<256;i++)a[i]=i;
 for(let i=255;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const j=seed%(i+1),v=a[j];a[j]=a[i];a[i]=v;
 }
 a.set(a.subarray(0,256),256);return a;
})();
function snowCorner(i,j,x,z){
 let r=.5-x*x-z*z;
 if(r<=0)return 0;
 const h=snowPerm[(i&255)+snowPerm[j&255]]&7;
 const a=h&1?-x:x,b=h&2?-z:z;
 r*=r;
 return r*r*(h&4?(a+b)*.70710678:h&1?b:(h&2?-x:x));
}
function snowTemp(x,z){
 const s=(x+z)*.366025404,i=floor(x+s),j=floor(z+s),t=(i+j)*.211324865,
 a=x-i+t,b=z-j+t,p=a>b?1:0,q=1-p;
 return 42*(snowCorner(i,j,a,b)+snowCorner(i+p,j+q,a-p+.211324865,b-q+.211324865)
   +snowCorner(i+1,j+1,a-.57735027,b-.57735027));
}
function gauss(x){return exp(-x*x)}
function pathAt(z){return -1.93+.29*sin(z*.68)+.21*cos(z*.86)+1.75*sm(6,14,z)}
function depthAt(x,z){
 const dx=x-pathAt(z);
 return sat(.67-.45*gauss(dx/.58)+.35*snowTemp(.34*x+9,.27*z)+.12*snowTemp(.82*x,.66*z+5)+.13*sm(3.5,6,abs(x)));
}
function heightAt(x,z){
 const dx=x-pathAt(z),a=.862*x+.507*z,b=.862*z-.507*x;
 const broad=snowTemp(a*.177+14.86,b*.141-6.39);
 const swell=snowTemp(.42*x-3.76,.37*z+10.6);
 const breeze=snowTemp(a*.83+b*.17,b*.37+8.2);
 const edge=sm(3.23,6.84,abs(x)),bank=sm(-.72,-2.74,z);
 const shoulder=.041*gauss((dx-.55)/.296)+.022*gauss((dx+.54)/.25);
 // A shallow, compressed lane and a few smooth asymmetric wind drifts.
 let h=.054+.151*broad+.055*swell+.019*breeze+.011*snowTemp(a*1.69+4.19,b*1.07);
 h+=.0048*snowTemp(3.9*x+6,3.5*z)+.0024*snowTemp(7.4*a,7.2*b);
 h+=shoulder*(.85+.46*breeze)-.049*gauss(dx/.46);
 h+=bank*(.084*sin(1.47*x-1.23*z)+.063*snowTemp(x*1.29,z*.73)+.039*snowTemp(x*3.6,z*2.9));
 h+=(.063+.113*edge)*bank+.104*edge*(.71+swell);
 h+=.175*gauss((x+1.24)/.62)*gauss((z+1.84)/.48)+.136*gauss((x-2.38)/.74)*gauss((z+1.47)/.68);
 h+=.078*gauss((x+.63*z-4.15)/1.23)*gauss((z-1.83)/1.92);
 h+=.060*gauss((x-.28*z+4.41)/1.32)*gauss((z-4.2)/2.46);
 h+=.082*sm(2.6,8,z)+sm(5,12,abs(x))*(1.04+.17*sin(z))+.12*max(0,z-9);
 // Keep the same distant cliff as the valley mesh, with a soft lip at the lookout.
 if(z< -2.55){
  const face=-2.55-z;
  const d=.795*pow(face,1.149)*(1+.023*sin(x*.318+face*.36))+.39*sm(1.1,6.7,face)*snowTemp(.133*x,.155*z);
  const shoulders=sm(.55,5.4,face)*(.98*sin(.452*x+.37*z)+.88*snowTemp(.246*x,.161*z)+.25*sin(1.33*x+.17*z)+.25*snowTemp(.484*x,.433*z));
  h-=min(108,d)*sm(-2.58,-3.19,z)-shoulders;
 }
 h+=sm(11,52,z)*(5.8+sin(x*.071)*2.4);
 return h;
}

let initialCover,trackMat,trace,bits=[],sparks,flurry,floating,powder,fresh=0;
const field=18,res=renderMode?3072:touch?1536:2048,unit=res/field,trail=[];
const snowPrints=new Map();
// R is broad compression for the vertex pass, G describes tread
// contact, B is snow displaced beyond the imprint. All channels are bounded.
function snowStamp(side,variant){
 const key=(side>0?4:0)+variant;
 if(snowPrints.has(key))return snowPrints.get(key);
 const stamp=document.createElement('canvas');
 const w=stamp.width=74,h=stamp.height=116;
 const dx=.271,dz=.425,k=stamp.getContext('2d');
 const im=k.createImageData(w,h),D=im.data,season=variant*2.11;
 // Ellipse distance in metres keeps the ridge width independent of size.
 function ellipse(x,y,rx,ry){return (hypot(x/rx,y/ry)-1)*min(rx,ry)}
 function join(a,b,r){let q=max(0,r-abs(a-b));return min(a,b)-q*q/(4*r)}
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   let x=((i+.5)/w-.5)*dx*side,y=((j+.5)/h-.5)*dz;
   let disorder=snowTemp(x*68+season,y*61-.3),variation=snowTemp(x*26+.6,y*21+season);
   x+=.0021*variation;y+=.0028*disorder;
   let d,pressure,detail,rim;
   {
     // Winter boot with a narrower instep and a rounded heel.
     const fore=ellipse(x-.005,y+.064,.067,.094);
     const instep=ellipse(x+.009,y-.014,.043,.077);
     const heel=ellipse(x+.003,y-.091,.053,.060);
     d=join(join(fore,instep,.019),heel,.018)+.0035*disorder+.005*variation;

     // The ball and heel bear more weight. Shallow alternating chevrons
     // press into compacted snow and disappear under a dusting of powder.
     const inside=1-sm(-.011,.004,d);
     const tread=.5+.5*cos(2*PI*(y+.48*abs(x+.002)+.0023*disorder)/.044);
     const sole=sm(.002,.012,abs(x))*(1-sm(.042,.060,abs(x)));
     const arch=gauss((y-.020)/.025);
     const rib=sole*sm(.24,.76,tread)*(1-.74*arch);
     detail=inside*(.24+.67*max(rib,.70*arch)+.08*variation+.041*disorder);
     pressure=.899*(1-sm(-.032,.018,d))*(1-.23*arch+.046*variation+.032*disorder);
     // Loose, broken snow on the sides. Use deterministic chips of varying
     // diameter rather than a light ring around the perimeter of the boot.
     const chips=snowTemp(x*43+season+3.88,y*58-3.21);
     const clump=sm(-.09,.42,.73*chips+.48*variation+.34*disorder);
     const off=.012+.008*variation+.005*chips;
     rim=(.24+.54*clump)*gauss((d-off)/(.011+.014*clump));
     rim+=.44*sm(.16,.52,chips+.27*disorder)*gauss((d-.030)/.014);
   }
   const alpha=sm(.002,.11,max(pressure,detail,rim));
   const a=4*(i+j*w);
   D[a]=255*sat(pressure);D[a+1]=255*sat(detail);D[a+2]=255*sat(rim);D[a+3]=255*alpha;
 }
 k.putImageData(im,0,0);
 const item={stamp,dx,dz};snowPrints.set(key,item);return item;
}
function press(x,z,angle,leg,depth,record=true){
 if(!trace||abs(x)>8.8||abs(z-3)>8.8)return;
 if(record){trail.push([x,z,angle,leg,depth,now]);if(trail.length>470)trail.shift()}
 const side=leg>0?1:-1,variant=(floor(x*43.9+z*31.8)&3);
 const {stamp,dx,dz}=snowStamp(side,variant),k=trace;
 k.save();k.translate((x/field+.5)*res,((z-3)/field+.5)*res);k.rotate(-angle);
 const scale=unit*(1+.027*sin(6.74*x-31.14*z));
 k.globalAlpha=.71+.29*sat(depth);k.imageSmoothingEnabled=true;
 k.drawImage(stamp,-dx*scale*.5,-dz*scale*.5,dx*scale,dz*scale);
 k.restore();trackMat.needsUpdate=true;
}
function refreshSnow(dt){
 if(!fresh||!trail.length)return;
 if((refreshSnow.last||0)>now)refreshSnow.last=0;
 if(now-(refreshSnow.last||0)>.75){
  refreshSnow.last=now;trace.save();trace.fillStyle='rgba(0,0,0,.043)';trace.fillRect(0,0,res,res);
  trace.restore();trackMat.needsUpdate=true;
 }
}

// Seamless, prefiltered snow grain. Blurred white noise gives soft, continuous
// clumps rather than visible square lattice cells. RG stores local slopes.
function snowMicrotexture(){
 const n=512,sz=n*n,mask=n-1;
 let state=0x4277cd19;
 function r(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 let a=new Float32Array(sz),b=new Float32Array(sz),total=new Float32Array(sz);
 const raw=new Uint8Array(4*sz);
 for(let i=0;i<sz;i++){
  a[i]=r()+r()+r()-1.5;
  raw[i*4+3]=floor(256*r());
 }
 for(let stride of [1,2,4,8]){
  for(let j=0;j<n;j++){
    const start=j*n;
    for(let i=0;i<n;i++)
      b[start+i]=.5*a[start+i]+.25*(a[start+((i-stride)&mask)]+a[start+((i+stride)&mask)]);
  }
  for(let j=0;j<n;j++){
    const p=((j-stride)&mask)*n,q=((j+stride)&mask)*n;
    for(let i=0;i<n;i++){
      let k=j*n+i;
      a[k]=.5*b[k]+.25*(b[p+i]+b[q+i]);
      total[k]+=a[k]*stride;
    }
  }
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const idx=j*n+i,nx=total[j*n+((i+1)&mask)]-total[j*n+((i-1)&mask)];
   const nz=total[((j+1)&mask)*n+i]-total[((j-1)&mask)*n+i];
   raw[idx*4]=clamp(128-117*nx,0,255);raw[idx*4+1]=clamp(128-117*nz,0,255);
   raw[idx*4+2]=clamp(128+102*total[idx],0,255);
 }
 const tex=new T.DataTexture(raw,n,n,T.RGBAFormat);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}

function addTerrain(){
 const cn=document.createElement('canvas');cn.width=cn.height=res;
 trace=cn.getContext('2d',{alpha:false});trace.fillStyle='#000';trace.fillRect(0,0,res,res);
 trackMat=new T.CanvasTexture(cn);trackMat.flipY=false;trackMat.generateMipmaps=false;
 trackMat.minFilter=T.LinearFilter;trackMat.magFilter=T.LinearFilter;
 // A single older set of tracks is mostly snowed in along the side path.
 for(let j=0;j<21;j++){
  const z=-1.95+j*.545+.041*sin(11.17*j),foot=j%2?1:-1;
  let heading=atan2(pathAt(z+.22)-pathAt(z-.22),.44);
  press(pathAt(z)+foot*.118+.029*sin(j*6.41),z,heading+foot*.093,foot,.34,false);
 }
 trace.fillStyle='rgba(0,0,0,.73)';trace.fillRect(0,0,res,res);
 initialCover=document.createElement('canvas');initialCover.width=initialCover.height=res;
 initialCover.getContext('2d').drawImage(cn,0,0);
 param('marks',trackMat);param('snowGrain',snowMicrotexture());param('snowing',0.);
 const mat=new T.MeshLambertMaterial({color:0xffffff});
 mat.onBeforeCompile=shade=>{
   Object.assign(shade.uniforms,u);
   shade.vertexShader=`uniform sampler2D marks;
    attribute vec2 snowShelter;
    varying vec2 shelter;
    varying vec2 spot;
    varying vec3 snowWorld;
    `+shade.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     shelter=snowShelter;
     spot=(position.xz-vec2(0.,3.))/18.+.5;
     vec3 m=texture2D(marks,spot).rgb;
     transformed.y+=-.043*m.r+.011*m.b;
     snowWorld=transformed;
   `);
   // Lambert supplies Three's light and shadow coordinates. Sample the real
   // filtered shadow map once, then mix the art-directed daylight colours.
   shade.fragmentShader=`
    uniform sampler2D marks,snowGrain;
    uniform float night,sunny,haze,warm,rose,northern;
    varying vec2 shelter;
    uniform vec3 groundShade,snowTint;
    varying vec2 spot;
    varying vec3 snowWorld;
    `+shade.fragmentShader
    .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
    .replace('#include <lights_fragment_begin>','')
    .replace('#include <lights_fragment_end>','')
    .replace('#include <lights_fragment_maps>','')
    .replace('#include <opaque_fragment>',`
     vec2 P=snowWorld.xz;
     float dist=distance(snowWorld,cameraPosition);
     float nearSnow=1.-smoothstep(2.,10.,dist);float face=smoothstep(2.79,6.08,-P.y);
     vec3 N=inverseTransformDirection(normal,viewMatrix);
     vec3 L=normalize(vec3(-.55,.51,-.72));
     #if NUM_DIR_LIGHTS > 0
       L=inverseTransformDirection(directionalLights[0].direction,viewMatrix);
     #endif
     float maskSnow=mix(1.,getShadowMask(),clamp(.38+.72*sunny-.345*haze-.193*night,.035,1.));
     maskSnow=mix(maskSnow,1.,smoothstep(6.6,10.45,abs(P.y)));
     vec3 m=texture2D(marks,spot).rgb;
     float track=m.r,pat=m.g,rim=m.b;
     // Wind combs the surface along one oblique axis. Separate, rotated
     // texture scales and trilinear mip filtering keep it stable in motion.
     mat2 R=mat2(.844,.536,-.536,.844);
     vec4 driftTex=texture2D(snowGrain,(R*P)*vec2(.21,.106)+.419);
     vec4 dustTex=texture2D(snowGrain,P*.79+.325);
     vec4 fineTex=texture2D(snowGrain,(R*P)*2.27);
     
     vec2 fineSlope=(driftTex.xy-.5)*.134+((dustTex.xy-.5)*.119+(fineTex.xy-.5)*.063)*nearSnow;
     float occlusion=0.;
     vec2 slope=vec2(0.);
     if(track+pat+rim>.001){
       vec2 stepUV=vec2(1./${res}.0,0.);
       vec3 left=texture2D(marks,spot-stepUV.xy).rgb,right=texture2D(marks,spot+stepUV.xy).rgb;
       vec3 back=texture2D(marks,spot-stepUV.yx).rgb,front=texture2D(marks,spot+stepUV.yx).rgb;
       vec3 relief=vec3(.98,.32,-.43)*(${res}.0/2800.);
       // Soft local occlusion by the up-sun wall of the footprint.
       vec2 ray=normalize(L.xz)*.00155;
       vec3 ridge=texture2D(marks,spot+ray).rgb;
       vec3 bank=texture2D(marks,spot+ray*2.47).rgb;
       occlusion=smoothstep(.11,.43,(track-ridge.r)*.86+.28*ridge.b)*.48+
                 smoothstep(.38,.75,track-bank.r+.24*bank.b)*.52;
       slope=vec2(dot(right-left,relief),dot(front-back,relief));
     }
     N=normalize(N+vec3(fineSlope.x+slope.x,0.,fineSlope.y+slope.y));
     float facing=dot(N,L);
     float sun=saturate(sunny),cloud=saturate(haze);

     // A horizon trace on the mesh keeps the lee of each drift cool. Small
     // ice grains broaden the terminator, especially under overcast skies.
     vec3 E=normalize(cameraPosition-snowWorld);
     float grazing=1.-saturate(dot(N,E));
     float horizon=mix(shelter.x,shelter.y,sun);
     float sunVis=maskSnow*(1.-horizon*(.73+.23*sun)*(1.-cloud)*(1.-.66*night));
     sunVis*=1.-occlusion*(.63+.16*sun)*(1.-.83*cloud)*(1.-.45*night);
     float facingLight=smoothstep(-.17,.61,facing);
     float front=facing-L.y;
     float direct=.62*facingLight+.38*saturate(.53+1.48*front);
     float shade=.11+.19*cloud+.045*night;
     float lit=.55+.188*sun-.094*night+(.76+.28*sun)*(direct-.55)+.16*front;
     lit=mix(lit,.58+.33*front,cloud*.87);
     lit=mix(shade,saturate(lit),sunVis);
     lit-=.192*track+.064*pat;
     vec3 snowC=mix(groundShade,snowTint,saturate(lit));
     float warmSky=warm+.69*rose;
     // Broad directional scattering from the low sun, fading to diffuse
     // skylight on the shaded side. No time-varying highlight noise.
     float scatter=smoothstep(-.16,.47,facing+.08*rim)*sunVis;
     float forward=pow(saturate(dot(-E,L)),3.);
     float shadeLight=(1.-scatter)*(1.-.85*cloud);
     snowC+=vec3(.093,.027,-.012)*warmSky*scatter*(.48+.63*forward);
     snowC+=vec3(-.031,-.013,.023)*shadeLight*(1.-.82*night);
     snowC+=vec3(.058,.038,.018)*grazing*scatter*(.33+forward)*(1.-night);
     snowC+=vec3(.003,.010,.025)*night*(.46+grazing);
     float northernSky=saturate(.37-.71*N.z+.44*grazing+.14*N.x);
     snowC+=vec3(-.011,.055,.030)*northern*northernSky*(1.-.62*track);

     float grain=(dustTex.b-.5)*.037+(fineTex.b-.5)*.066+(fineTex.a-.5)*.018;
     // The coarse facet picks a tiny, fixed group of grains. Mipmapping
     // and a footprint limit extinguish them before they become subpixel.
     float facet=smoothstep(.79,.966,dustTex.a)*smoothstep(.42,.69,dustTex.b);
     float facetLight=.13+.87*smoothstep(.14,.56,facing);
     float sparkle=facet*facetLight*(1.-smoothstep(1.85,4.95,dist))*sunVis*(.53+.47*sun)*(1.-cloud)*(1.-.79*night);
     float variation=(1.-.65*track+.72*rim)*nearSnow*grain+.018*(driftTex.b-.5);
     snowC*=1.+variation-.066*track-.119*pat+.019*rim;
     snowC+=vec3(.061,.085,.099)*sparkle;
     snowC+=vec3(.037,.018,.009)*rim*scatter*(1.-night);
     // Preserve skylight even in deep tracks. Both palette colours are sRGB.
     float streak=.48+.24*driftTex.b+.162*sin(.57*P.x+.15*P.y)+.096*cos(1.4*P.x-.7*P.y);
     snowC=mix(snowC,mix(groundShade*.91,snowTint,clamp(streak*.63+.57*(facing-.68),.08,.95)),face*.89);
     snowC=clamp(snowC,vec3(.018),vec3(1.));
     outgoingLight=pow((snowC+vec3(.055))/1.055,vec3(2.4));
     #include <opaque_fragment>
   `);
 };
 const N=renderMode?488:touch?280:360,edge=38,span=N+2*edge;
 const geom=new T.PlaneGeometry(16,16,span,span),pos=geom.attributes.position;
 const axis=i=>i<edge?-8-pow((edge-i)/edge,2)*65:i>N+edge?8+pow((i-N-edge)/edge,2)*65:((i-edge)/N-.5)*16;
 for(let i=0;i<pos.count;i++){
   const x=axis(i%(span+1)),z=axis(floor(i/(span+1)))+3;
   pos.setXYZ(i,x,heightAt(x,z),z);
 }

 // Resolve the two solar azimuths once on the actual heightfield. Sample
 // true horizontal distances also on the lower-density distant skirt.
 const shelter=new Float32Array(2*pos.count);
 const width=span+1,driftSteps=[2,4,6,9,14,20,29,42,60,87,128,186,255];
 for(let j=0;j<=span;j++)for(let i=0;i<=span;i++){
   const k=j*width+i,y=pos.getY(k),x=pos.getX(k),z=pos.getZ(k);
   for(let side=0;side<2;side++){
     let horizon=-1;
     for(const n of driftSteps){
       const a=i-n,b=j-Math.round((side?.496:.867)*n);
       if(a<0||b<0)break;
       const l=a+b*width,dx=pos.getX(l)-x,dz=pos.getZ(l)-z;
       const rise=(pos.getY(l)-y-.008)/sqrt(dx*dx+dz*dz);
       horizon=max(horizon,rise)
     }
     shelter[2*k+side]=side?sm(.234,.347,horizon):sm(.145,.341,horizon);
   }
 }
 geom.setAttribute('snowShelter',new T.BufferAttribute(shelter,2));
 geom.computeVertexNormals();
 terrain=new T.Mesh(geom,mat);terrain.name='Alpine snowfield';terrain.receiveShadow=true;scene.add(terrain);
}
function particles(){
 const blob=document.createElement('canvas');blob.width=blob.height=64;const k=blob.getContext('2d');let g=k.createRadialGradient(32,32,0,32,32,32);
 for(let [x,a] of [[0,.98],[.26,.73],[.58,.31],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')');
 k.fillStyle=g;k.fillRect(0,0,64,64);const stamp=new T.CanvasTexture(blob);
 function cloud(count,size,opacity){
  let d=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(count*3),3);d.setAttribute('position',p);
  let ob=new T.Points(d,new T.PointsMaterial({size,map:stamp,transparent:true,depthWrite:false,opacity,blending:T.NormalBlending}));ob.frustumCulled=false;scene.add(ob);return ob
 }
 flurry=cloud(2300,.031,.86);floating=cloud(700,.064,.64);powder=cloud(340,.036,.84);
 for(let ob of [flurry,floating]){const a=ob.geometry.attributes.position;for(let i=0;i<a.count;i++)a.setXYZ(i,rand(-12,12),rand(-3,11),rand(-9,12))}
}
function puff(x,y,z,force){
 const boost=force>10?1:.72;
 for(let i=0;i<force;i++){
   const a=rand(0,PI*2),r=rand(.012,.071),speed=rand(.13,.58)*boost;
   bits.push({t:0,x:x+r*cos(a),z:z+r*sin(a),y,vx:cos(a)*speed+.062,vz:sin(a)*speed,vy:rand(.24,1.35)*boost})
 }
}
function drift(dt){
 u.snowing.value=damp(u.snowing.value,fresh?1:0,2,dt);
 for(let ob of [flurry,floating]){
  ob.visible=u.snowing.value>.02;if(!ob.visible)continue;
  let p=ob.geometry.attributes.position;ob.material.opacity=u.snowing.value*(ob===flurry?.84:.49);
  for(let i=0;i<p.count;i++){
   let x=p.getX(i)+dt*(.31+.56*sin(now*.95+i)),y=p.getY(i)-dt*((ob===flurry?.56:.97)+.24*sin(317*i)),z=p.getZ(i)+dt*.2*sin(i*.3+now);
   p.setXYZ(i,x>12?-12:x,y< -1?10:y,z);
  }p.needsUpdate=true;
 }
 const a=powder.geometry.attributes.position;bits=bits.filter(b=>b.t<.4).slice(-a.count);
 powder.geometry.setDrawRange(0,bits.length);
 for(let i=0;i<bits.length;i++){
  const b=bits[i];b.t+=dt;let tt=b.t;
  a.setXYZ(i,b.x+tt*b.vx,b.y+tt*b.vy-4.6*tt*tt,b.z+tt*b.vz)
 }
 if(bits.length)a.needsUpdate=true;
}
