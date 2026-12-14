// The flight has its own terrain and lighting rig, so the walking view can
// retain the original photograph's focal length and geography.
let valleySet;
function laneAt(z){return 3.88*sin((z+71)*.042)+2.32*sin((z+48)*.076)-1.93}
function fieldHeight(x,z){
 const r=abs(x-laneAt(z));
 return .83*sin(x*.052+z*.017)+.44*cos(z*.073-.3)+.34*snowTemp(x*.037,z*.017)-.065*snowTemp(z*.18,x*.12)
    +.024*snowTemp(x*.39,z*.64)+.23*gauss((r-3.4)/.74)-.115*(1-sm(1.7,3.62,r))+.13*sm(5,22,r)
    +sm(-142,-248,z)*(10.8+3.5*cos(.062*x)+2*sin(z*.117)+4*snowTemp(x*.021,z*.023))+.028*max(0,-z-110);
}
function makeVillage(){
 let state=1981783;
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296),between=(a,b)=>mix(a,b,random());
 const village=new T.Scene(),plots=[],trees=[],beams=[],embers=[];
 const bg=scene.children.find(n=>n.isMesh&&n.renderOrder===-99).clone();bg.rotation.y=PI;village.add(bg);
 const light=new T.DirectionalLight(0xffb97c,3.5),sky=new T.HemisphereLight(0xb4cbff,0xa1b3d1,2.3);
 const direction=new V(-.89,.341,-.72).normalize();
 const side=renderMode?4096:touch?1536:2560;
 light.target.position.set(0,3,-43);light.position.copy(light.target.position).addScaledVector(direction,196);
 light.castShadow=true;light.shadow.mapSize.set(side,side);
 Object.assign(light.shadow.camera,{left:-130,right:130,bottom:-62,top:62,near:2,far:430});
 light.shadow.camera.updateProjectionMatrix();light.shadow.bias=-.000061;light.shadow.normalBias=.028;
 light.shadow.autoUpdate=false;light.shadow.needsUpdate=true;
 village.add(light,light.target,sky);
 // Create a single, irregular snowfield for lanes, gates, worn paths, troughs
 // and the blue contact shadows of the cabins. Co-ordinates are metres.
 const canvas=document.createElement('canvas'),mapSide=touch?1536:renderMode?4096:2560;
 canvas.width=canvas.height=mapSide;
 const k=canvas.getContext('2d',{alpha:false}),unit=mapSide/360;
 k.scale(unit,unit);k.translate(180,242);k.fillStyle='#fff';k.fillRect(-180,-242,360,360);
 k.lineJoin='round';k.lineCap='round';
 function track(points,width,alpha,col='#495477'){
  k.beginPath();for(const [x,z] of points)k.lineTo(x,z);
  k.strokeStyle=col;k.globalAlpha=alpha;k.lineWidth=width;k.stroke();k.globalAlpha=1;
 }
 function ao(x,z,w,d,a){
  k.save();k.translate(x,z);k.rotate(-a);
  k.fillStyle='#16203b';
  for(let j=0;j<10;j++){let edge=j*.239;
    k.globalAlpha=(1-j/11)*.144;k.beginPath();k.roundRect(-w*.5-edge,-d*.5-edge,w+2*edge,d+2*edge,.25+edge);k.fill()}
  k.restore()
 }
 function footpath(points,w){
   track(points,w+.59,.082);track(points,w,.168);track(points,w*.80,.084);
   for(let i=0;i<13;i++){
    const t=between(-.5,.5)*w;
    track(points.map(([x,z],j)=>[x-.1*sin(.4*j+i),z+t+.061*sin(j*1.2-i)]),between(.068,.15),between(.02,.12))
   }
 }
 const path=Array.from({length:360},(_,i)=>[laneAt(104-i),104-i]);
 track(path,6.14,.11);track(path,4.9,.09);track(path,4.17,.1);
 for(let j=0;j<66;j++){
  const y=between(-1.95,1.95);
  track(path.map(([x,z])=>[x+y+.14*sin(j+z*.155)+.035*sin(z*1.15+y)+.055*cos(z*.321+j*.73),z]),between(.054,.209),between(.025,.125))
 }
 for(let s of [-1,1])for(let j of [-1,1]){
  const tp=path.map(([x,z])=>[x+s*.79+.44*cos(z*.089)+j*.19+.13*sin(z*.25+j*.154),z]);
  track(tp,.21,.17);track(tp.map(([x,z])=>[x+.112,z]),.083,.32,'#fcfcff')
 }
 for(let z=57;z>-185;z-=.53){
  let x=laneAt(z)+2.09+.32*sin(z*.244)+(Math.round(z/.53)%2?.09:-.09);
  track([[x,z],[x+.025,z-.17]],.109,.49)
 }
 // A cluster of farms on each bank of the through-road, with changing
 // orientation, outbuildings and breaks where the cross-streets enter.
 const lanes=[32,-29,-102,-163];
 for(const z of lanes){
  const p=Array.from({length:110},(_,i)=>[i*2-108,z+.062*(i*2-108)+1.24*sin((i*2-108)*.08)]);
  footpath(p,3.84)
 }
 function addHome(x,z,w,d,a,small=false){
   const y=fieldHeight(x,z)-.1;
   const o={x,y,z,w,d,a,small,id:plots.length};plots.push(o);
   if(z>-72||z<-94)ao(x,z,w+.51,d+.52,a);
   const ex=x+sin(a)*d*.5,ez=z+cos(a)*d*.5;
   if(!small&&abs(x)<32){
    const tz=ez+1.6+between(-1,2),tx=laneAt(tz);
    footpath([[ex,ez],[ex+sin(a)*1.73,ez+cos(a)*1.73],[mix(ex,tx,.44),tz-.34],[tx,tz]],1.23);
   }
   return o
 }
 function rail(x,z,X,Z){
  if(abs(x)>77||z< -78||Z< -78||z>74)return;
  let n=Math.ceil(hypot(x-X,z-Z)/between(2.05,2.58)),last;
  for(let i=0;i<=n;i++){
   let t=i/n,b=mix(x,X,t)+between(-.052,.052),c=mix(z,Z,t)+between(-.052,.052);
   const h=fieldHeight(b,c),y=h+between(.76,1.15),lean=between(-.07,.07);
   beams.push([b,h-.15,c,b+lean,y,c+.02,.138,0],[b+lean,y,c+.02,b+lean,y+.072,c+.02,.169,1]);
   if(last){
    let [l,m,v]=last;
    for(const offset of [.18,.55]){
     beams.push([l,v-offset,m,b,y-offset,c,.105,0]);
     if(offset<.3)beams.push([l,v-offset+.078,m,b,y-offset+.078,c,.085,1]);
    }
   }
   last=[b,c,y]
  }
  track([[x,z],[X,Z]],.9,.15);track([[x,z],[X,Z]],.37,.21)
 }
 for(let side of [-1,1]){
   const bounds=[93,...lanes,-202];
   for(let i=1;i<bounds.length;i++){
    const z1=bounds[i-1],z0=bounds[i],n=Math.round((z1-z0)/20),dz=(z1-z0-5.7)/n;
    for(let j=0;j<n;j++){
     const mid=z0+2.87+(j+.5)*dz,z=mid+between(-1.28,1.28),bx=laneAt(mid);
     const fx=bx+side*between(13,16.6),front=random()<.4;
     const a=(front?-side*1.57:0)+between(-.194,.194);
     const w=between(6.9,9.18),d=between(9.45,min(dz-3.44,13.15));
     addHome(fx,z,w,d,a);
     const lo=mid-dz*.5,hi=mid+dz*.5;
     const left=laneAt(lo)+side*4.97,right=laneAt(hi)+side*4.92;
     const gate=clamp(z+(front?0:d*.5+1.19),lo+2,hi-1.44);
     rail(left,lo,laneAt(gate-.95)+side*4.83,gate-.95);
     rail(laneAt(gate+1.19)+side*4.87,gate+1.19,right,hi);
     if(random()<.85)rail(left,lo,fx+side*10,lo+between(-.39,.52));
     if(random()<.7)addHome(fx+side*between(11.69,13.4),mid+between(-3.84,3.84),between(4,5.71),between(5.42,7.17),a+between(-.13,.13),true);
    }
   }
   for(let col=0;col<5;col++){
    let x=side*(41+col*17.67);
    for(let z=-194+random()*17;z<79;z+=between(16.88,23.86)){
     if(random()<.12||col>3&&random()<.42)continue;
     const small=random()<.22;
     let xx=x+between(-2.14,2.14);
     addHome(xx,z,small?5.3:between(6.8,9.2),small?6.65:between(9.77,12.94),.23*sin(z*.054+col)+between(-.22,.22)+(random()<.32?1.571:0),small);
     if(col<2)rail(xx-side*8,z-8.5,xx+side*8,z-8.5)
    }
   }
 }
 const farSide=new T.Group();farSide.name='North bank beyond the bend';village.add(farSide);
 const flues=buildLodges(village,plots.filter(o=>o.z>-72));
 buildLodges(farSide,plots.filter(o=>o.z<=-72));
 function plant(x,z,h,pine){
   const Y=fieldHeight(x,z);
   if(abs(x-laneAt(z))<4.77&&z> -175)return;
   if(z< -25&&z> -90&&abs(x)<5.95)return;
   if(abs(x)<123&&z> -195){
    for(const p of plots){if(abs(p.z-z)>12||abs(p.x-x)>12)continue;
     let dx=x-p.x,dz=z-p.z;
     if(abs(dx*cos(p.a)-dz*sin(p.a))<p.w*.5+(pine?2.67:1.32)&&abs(dx*sin(p.a)+dz*cos(p.a))<p.d*.5+(pine?2.67:1.32))return}
   }
   if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<(pine?6.25:2.89)))return;
   trees.push({x,y:Y-.12,z,h,id:trees.length,pine});
   if(z> -172&&abs(x)<82)ao(x,z,pine?1.56:.41,pine?1.56:.41,0)
 }
 for(let s of [-1,1])for(let z=-174;z<68;z+=between(5.2,13.5)){
   plant(laneAt(z)+s*between(5.03,7),z,between(5.9,12.1),random()<.28)
 }
 for(let i=0;i<860;i++){
   let x=between(-91,91),z=between(-192,72),pine=random()<.38;
   plant(x,z,between(5.84,14.99),pine)
 }
 for(let i=0;i<700;i++){
   let x=between(-140,140),z=between(-249,-180)+14*sin(x*.073);
   plant(x,z,between(7,21),random()<.49)
 }
 buildVillageTrees(village,trees.filter(o=>o.z> -82));
 buildVillageTrees(farSide,trees.filter(o=>o.z<=-82));
 const poles=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),beams.length);
 const a1=new V(),a2=new V(),b1=new T.Object3D(),up=new V(0,1,0);
 for(let i=0;i<beams.length;i++){
  const [x,y,z,X,Y,Z,r,s]=beams[i];a1.set(x,y,z);a2.set(X,Y,Z);
  b1.position.lerpVectors(a1,a2,.5);b1.scale.set(r,a1.distanceTo(a2)+.02,r);
  b1.quaternion.setFromUnitVectors(up,a2.sub(a1).normalize());b1.updateMatrix();poles.setMatrixAt(i,b1.matrix);
  poles.setColorAt(i,new C(s?0xe1e6ef:0x674a37).multiplyScalar(between(.68,1.08)));
 }
 poles.castShadow=poles.receiveShadow=true;village.add(poles);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 const geom=new T.PlaneGeometry(360,360,touch?284:512,touch?350:600);
 const attr=geom.attributes.position;
 for(let i=0;i<attr.count;i++){
   let x=attr.getX(i),z=-attr.getY(i)-62;
   attr.setXYZ(i,x,fieldHeight(x,z)-144*sm(-84,-109,z),z)
 }
 geom.computeVertexNormals();
 const mat=new T.MeshLambertMaterial({color:0xe6ebf6,map});
 mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 turf;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n turf=position;');
   s.fragmentShader='varying vec3 turf;\n'+noiseGL+'\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 p=turf.xz;
   float drifts=.33*(fb(p*.31)-.5)+.083*(gn(p*vec2(1.13,3.28))-.5)+.072*(gn(p*7.)-.5)+.05*(gn(p*23.)-.5);
   diffuseColor.rgb*=1.+drifts;
   `);
 };
 const ground=new T.Mesh(geom,mat);ground.receiveShadow=true;village.add(ground);
 // The remote northern bank fills high-angle establishing views.
 // Once it lies above the frustum, the wooded ridge continues the trail.
 const cap=new T.PlaneGeometry(360,160,200,124),loc=cap.attributes.position,tex=cap.attributes.uv;
 for(let j=0;j<loc.count;j++){
  const x=loc.getX(j),z=-loc.getY(j)-162;
  loc.setXYZ(j,x,fieldHeight(x,z)-.07,z);tex.setXY(j,.5+x/360,.5-(z+62)/360);
 }
 cap.computeVertexNormals();
 const bank=new T.Mesh(cap,mat);bank.receiveShadow=true;farSide.add(bank);
 const smoke=chimneyMist(village,flues,random);
 return {village,light,sky,direction,side,smoke,bg,plots,trees,farSide}
}
function chimneyMist(village,flues,random){
 // One draw call, with each wisp expanding as it clears the roof.
 const p=[],attr=[];
 for(const f of flues){
  if(abs(f.x)>75||f.z< -184||f.z>87||random()>.34&&abs(f.x)>17||random()<.22&&abs(f.x)>16)continue;
  const phase=random()*9.2;
  for(let j=0;j<34;j++){
   p.push(f.x,f.y,f.z);attr.push((j+random()*.48)/34,phase,.58+.38*random(),random()*2-1)
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setAttribute('flow',new T.Float32BufferAttribute(attr,4));
 const mat=new T.ShaderMaterial({uniforms:{tt:{value:0},night:u.night,warm:u.warm,rose:u.rose,px:{value:1080}},
  transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 flow;uniform float tt,px;varying float life,seed,wing;
    void main(){
     float s=flow.y,t=fract(flow.x+.139*tt+.2*s);life=t;seed=s;wing=flow.z;
     float height=(7.9+2.41*sin(s*5.))*t;
     vec3 loc=position+vec3(t*(.92+6.99*t)+(.76*sin(7.*t-1.26*tt+s)+.71*flow.w)*t,height+.42*t*sin(6.*flow.x+s),
                 t*(1.91*t+1.04*cos(6.*t-tt+s)+flow.w));
     vec4 pos=modelViewMatrix*vec4(loc,1.);gl_Position=projectionMatrix*pos;
     gl_PointSize=px*projectionMatrix[1][1]*(.49+4.1*t+4.54*t*t)*wing/max(1.,-pos.z);
    }`,
  fragmentShader:`varying float life,seed,wing;uniform float night,warm,rose,tt;
    ${noiseGL}
    void main(){
     vec2 q=gl_PointCoord-.5;
     float val=fb(q*6.+vec2(3.*seed,.45*tt-life));
     float profile=1.-smoothstep(.016,.50,length(q)+.16*(val-.5));
     float a=smoothstep(.0,.06,life)*(1.-smoothstep(.02,1.,life));
     vec3 col=mix(vec3(.67,.72,.83),vec3(.985,.799,.674),warm+rose);
     gl_FragColor=vec4(mix(col,vec3(.16,.24,.40),night),.356*profile*profile*a*(.4+val)*wing);
    }`});
 const obj=new T.Points(geo,mat);obj.frustumCulled=false;obj.renderOrder=8;village.add(obj);return mat.uniforms
}

function renderHamlet(un){
 if(!valleySet)valleySet=makeVillage();
 const {village,light,sky,direction,side,smoke,bg}=valleySet;
 const n=u.night.value,w=u.warm.value,h=u.haze.value,s=u.sunny.value,r=u.rose.value;
 const l=lighting;
 valleySet.farSide.visible=un.tripTime.value<2.78;
 bg.position.set(cam.position.x,cam.position.y-16,cam.position.z).lerp(overlook,sm(3.1,5.65,un.tripTime.value));
 const t=un.filmClock.value;
 sky.color.setRGB(.454-.105*w-.034*r-.36*n,.591-.08*w-.096*r-.41*n,.899-.065*s-.41*n);
 sky.groundColor.setRGB(.366-.25*n,.412-.27*n,.603-.29*n);
 sky.intensity=2.13-.87*n+.37*h;
 light.color.setRGB(1.-.59*n,.492+.191*s+.215*h-.193*r+.18*n,.219+.18*s+.354*h+.104*r+.62*n);
 light.intensity=3.97*w+3.49*s+.47*h+1.83*r+.41*n;
 smoke.tt.value=t;smoke.px.value=renderer.domElement.height*.5;
 renderer.render(village,cam);
 un.cabinDepth.value=light.shadow.map.texture;un.cabinSun.value=light.shadow.matrix;
}

const hamletGL=`
uniform mat4 cabinSun;uniform sampler2D cabinDepth;uniform vec3 localOffset;
float passage(vec3 p){
 vec3 m=(cabinSun*vec4(p,1.)).xyz;
 if(m.x<=0.||m.x>=1.||m.y<=0.||m.y>=1.)return 1.;
 vec4 val=texture2D(cabinDepth,m.xy);
 float depth=dot(val,vec4(.0000000596,.0000152588,.00390625,1.))*.99609375;
 return smoothstep(m.z-.00124,m.z+.00055,depth);
}
float airLayer(vec3 P,float t){
 vec3 c=P-vec3(.78*t,.0,.31*t);
 vec3 d=c*vec3(.079,.145,.115);
 float textureFog=billow(d+vec3(.22*sin(.36*c.z),.19*sin(.51*c.x),.0));
 float band=c.z+.39*c.x+2.72*sin(.12*c.x)+2.3*textureFog;
 float dip=1.37*sin(.103*c.z+.132*c.x)+.74*cos(.29*c.x-.18*c.z);
 float y=c.y+dip+textureFog*2.7;
 float farBank=bell((y-9.6-1.7*dip)/5.3)*smoothstep(43.,142.,-c.z)*.0108;
 float ribbon=bell((band+13.6)/9.05)*bell((y-24.8+1.91*dip)/5.81)*.123;
 float stream=bell((c.z-.34*c.x+34.5+textureFog*5.)/6.1)*bell((y-12.4)/3.24)*.044;
 float blue=bell((y-4.9)/3.23)*(.0048+.0048*sin(.113*c.x+.126*c.z+.4));
 float patches=bell((band-37.)/8.5)*bell((y-11.62)/4.27)*.025;
 float cover=smoothstep(-.57,.43,textureFog+.096*sin(.26*c.x+.274*c.z));
 return (farBank+stream+blue+patches+ribbon)*(.12+cover*1.23)*(.886*morning+1.39*airMoisture+.45*roseVeil+.18*gold+.15*n+.084);
}
vec3 hamletAir(vec3 raw,float dz){
 vec3 origin=eyeAt*vec3(-1.,1.,-1.)+localOffset;
 vec3 ray=(eyeRay*vec4(v*2.-1.,1.,1.)).xyz;
 float slant=length(ray);ray/=slant;ray.xz*=-1.;
 float hit=min(350.,slant/max(.0001,dz));
 float m0=0.,m1=min(176.,hit);
 bool bg=dz<.0003;
 if(abs(ray.y)>.0001){
   float d0=(-2.65-origin.y)/ray.y,d1=(46.-origin.y)/ray.y;
   m0=max(0.,min(d0,d1));m1=min(m1,max(d0,d1));
 }
 float nearGlow=max(0.,dot(ray,solar));
 vec3 ambient=mix(vec3(.214,.327,.564),vec3(.039,.079,.199),n)+vec3(.19,.16,.102)*airMoisture;
 vec3 warm=vec3(1.32,.722,.313)*morning+vec3(.706,.632,.49)*gold+vec3(1.14,.369,.386)*roseVeil;
 vec3 fogColor=vec3(0.);float trans=1.;
 if(m1>m0){
  const int N=${renderMode?52:touch?17:26};
  float ds=(m1-m0)/float(N);
  float dist=m0+(.09+.82*jitter(gl_FragCoord.xy))*ds;
  float sun=pow(nearGlow,5.);
  for(int i=0;i<N;i++){
   vec3 p=origin+ray*dist;
   float den=airLayer(p,tripTime-3.8);
   if(den>.00005){
    float vis=passage(p);
    float above=smoothstep(3.7,16.,p.y);
    float tr=exp(-ds*den);
    vec3 l=ambient*(.56+.29*above+.26*vis)+warm*(.078+.92*vis)*(.262+.195*above+.58*sun);
    fogColor+=trans*(1.-tr)*l;
    trans*=tr;if(trans<.016)break;
   }
   dist+=ds;
  }
 }
 if(!bg){
  float depthAir=1.-exp(-pow(max(.0001,hit)*(.00311+.0027*airMoisture),1.61));
  vec3 far=mix(vec3(.302,.392,.596)+vec3(.117,.033,.001)*morning,vec3(.065,.108,.233),n);
  raw=mix(raw,far,depthAir*.86);
  raw*=1.+.032*morning;
 }
 vec3 combined=fogColor+raw*trans;
 combined+=nearGlow*nearGlow*nearGlow*nearGlow*warm*.061;
 combined=pow(max(vec3(.00001),combined),vec3(1.+.122*morning))*vec3(1.058,1.027,1.005);
 vec3 extra=max(vec3(0.),combined-.78);
 return min(combined,vec3(.78))+.22*(1.-exp(-extra/.22));
}`;
