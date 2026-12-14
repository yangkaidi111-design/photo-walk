// A ground-hugging volume for the approach to the Alpine overlook.
// Depth is in metres. Sunlight passes through the tree geometry before
// illuminating the mist. An orthographic depth atlas is shared by all frames.
function cloudTexture(){
  const N=64,L=N*N*N,vox=new Uint8Array(L);
  let state=0x346d5482;
  for(let j=0;j<L;j++){state^=state<<13;state^=state>>>17;state^=state<<5;vox[j]=state&255}
  const d=new T.Data3DTexture(vox,N,N,N);
  d.format=T.RedFormat;d.type=T.UnsignedByteType;d.wrapS=d.wrapT=d.wrapR=T.RepeatWrapping;
  d.minFilter=d.magFilter=T.LinearFilter;d.unpackAlignment=1;d.needsUpdate=true;return d;
}
function fogKit(){
  const side=renderMode?3072:touch?1024:1536;
  const lightCam=new T.OrthographicCamera(-46,46,32,-32,.05,180);
  const origin=new V(0,6,26);
  const direction=new V(-.82,.327,-.76).normalize();
  lightCam.position.copy(origin).addScaledVector(direction,84);
  lightCam.lookAt(origin);lightCam.updateMatrixWorld();
  const zmap=new T.WebGLRenderTarget(side,side,{depthTexture:new T.DepthTexture(side,side,T.UnsignedIntType)});
  zmap.texture.generateMipmaps=false;
  // Only timber should occlude skylight in this pass; the mountains are far away.
  const shown=[];
  for(const obj of scene.children)if(obj!==wood&&obj.visible&&!obj.isLight){shown.push(obj);obj.visible=false}
  const previous=renderer.getRenderTarget();
  renderer.setRenderTarget(zmap);renderer.render(scene,lightCam);renderer.setRenderTarget(previous);
  for(const obj of shown)obj.visible=true;
  const S=new T.Matrix4().multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse);
  return {treeShadow:{value:zmap.depthTexture},sunFrame:{value:S},windField:{value:cloudTexture()},solar:{value:direction},
    eyeRay:{value:new T.Matrix4()},eyeAt:{value:new V()},morning:u.warm,roseVeil:u.rose,gold:u.sunny,aur:u.northern,
    airMoisture:u.haze,tripTime:{value:-100},invAtlas:{value:1/side},filmClock:{value:0}}
}
const rayFogGL=`
precision highp sampler3D;
uniform sampler3D windField;
uniform sampler2D treeShadow;
uniform mat4 sunFrame,eyeRay;
uniform vec3 eyeAt,solar;
uniform float morning,roseVeil,gold,aur,airMoisture,tripTime,invAtlas,filmClock;
float field(vec3 p){return texture(windField,(p+.5)/64.).r-.5;}
float billow(vec3 p){
 vec3 b=p;
 float a=field(b);
 b=b.yzx*2.09+vec3(11.,27.,18.);
 a+=.522*field(b);
 b=b.zxy*2.17+vec3(5.11,14.7,7.5);
 a+=.256*field(b);
 a+=.126*field(b.yzx*2.04);
 return a;
}
float bell(float x){return exp2(-1.442695*x*x);}
float sunAccess(vec3 p,float r){
 vec3 v=(sunFrame*vec4(p,1.)).xyz*.5+.5;
 float first=texture2D(treeShadow,v.xy).r;
 float next=texture2D(treeShadow,v.xy+vec2(.77,-.91)*invAtlas*r).r;
 float last=texture2D(treeShadow,v.xy+vec2(-1.05,-.37)*invAtlas*r).r;
 float d=v.z-.00062;
 vec3 v1=smoothstep(vec3(d-.00074),vec3(d+.00089),vec3(first,next,last));
 return dot(v1,vec3(.40,.30,.30));
}
float densityAt(vec3 loc,float clock,float fly){
 // Lower curtain sits below the tree tips. A higher, broken filament crosses
 // the ray on the far side. The wind carries both across the trail.
 vec3 p=loc-vec3(.53*clock,0.,.178*clock);
 float lane=loc.z-.27*loc.x;
 float a=sin(.225*p.z-.157*p.x);
 float y=loc.y-.074*(loc.z-9.);
 vec3 q=p*vec3(.156,.297,.182);
 float textureFog=billow(q+vec3(.23*sin(.43*p.z),.36*a,.33*sin(.28*p.x)));
 float vertical=y-9.35-1.48*a-1.22*sin(.48*p.x+.17*p.z)-1.33*textureFog;
 float sheet=bell(vertical/3.04);
 float body=smoothstep(5.,13.5,lane)*(1.-smoothstep(20.,28.,lane));
 float vein=1.-smoothstep(1.,7.3,abs(lane-17.+sin(.5*p.x)-.45*p.x));
 float core=sheet*(.060+.156*body+.109*vein)*smoothstep(-.605,.355,textureFog+.14*body);
 float drape=bell((y-10.48+1.45*a+4.4*textureFog)/2.08)*smoothstep(-.21,.44,textureFog)*.096;
 float gap=smoothstep(-.27,.65,field(p*vec3(.091,.058,.075)-15.)+textureFog*.73);
 float wreath=bell((y-13.1-1.3*a-2.55*textureFog)/2.91)*gap*smoothstep(21.,32.,lane)*.168;
 float low=bell((y-4.72+2.16*textureFog+.92*a)/1.97)*(.004+.044*gap)*smoothstep(5.,11.,lane);
 float cleft=smoothstep(.18,1.15,-sin(.22*p.z+.49*p.x)+.8*textureFog);
 float clearAir=.34+.66*smoothstep(-.63,.21,textureFog+.23*a);
 float base=smoothstep(5.5,11.5,lane)*mix(.22,1.10,clearAir)*(1.-.58*cleft);
 // A lower ribbon of vapour arches over the snow path. Near the trail the
 // ribbon is broken by vortices at the upwind edge of the tall trees.
 float airlane=loc.z-.31*loc.x;
 float curl=1.85*textureFog+.41*sin(p.z*2.43);
 float belt=bell((airlane-15.63+curl+.45*p.x)/3.82)*bell((loc.y-8.24+1.55*sin(.55*p.z+.25*p.x)+curl)/3.03);
 float rip=bell((airlane-12.3+2.9*textureFog)/2.1)*bell((loc.y-6.47+curl+.79*p.x)/1.7);
 float curtain=(.37*belt+.154*rip)*(.52+.61*smoothstep(-.12,.31,textureFog));
 return smoothstep(4.85,12.9,loc.z)*(base*(core+drape+wreath)+low+curtain)*(1.-.79*smoothstep(5.,7.16,tripTime))*(.80*morning+1.28*airMoisture+.46*roseVeil+.22*gold+.21*n+.08)*(1.-smoothstep(63.,76.,loc.z));
}
vec3 volume(vec3 raw,float dz){
 vec3 ray=(eyeRay*vec4(v*2.-1.,1.,1.)).xyz;
 float slant=length(ray);ray/=slant;
 float farD=min(63.,slant/max(.0001,dz));
 if(eyeAt.z<4.8&&ray.z<=0.)return raw;
 float cutLo=0.,cutHi=farD;
 if(abs(ray.y)>.0001){
    float lo=(.47-eyeAt.y)/ray.y,hi=(28.-eyeAt.y)/ray.y;
    cutLo=max(0.,min(lo,hi));cutHi=min(farD,max(lo,hi));
 }
 if(cutHi<=cutLo||max(eyeAt.z,eyeAt.z+ray.z*cutHi)<4.5)return raw;
 float day=1.-n;
 float clock=filmClock-16.;
 float around=smoothstep(.08,1.3,tripTime)*(1.-smoothstep(7.12,8.,tripTime));
 float direct=clamp(.94*morning+gold+.61*roseVeil+.11*airMoisture,0.,1.);
 float g=max(.0,dot(ray,solar));
 float halo=g*g*g*g;
 vec3 skylight=mix(vec3(.261,.369,.555),vec3(.106,.192,.358),morning*.79+roseVeil*.65);
 skylight=mix(skylight,vec3(.028,.071,.163)+aur*vec3(.0,.037,.004),n);
 vec3 beam=vec3(2.06,1.10,.397)*morning+vec3(1.29,.97,.62)*gold+vec3(1.04,.357,.379)*roseVeil;
 vec3 L=vec3(0.);float trans=1.;
 const int N=${renderMode?42:touch?15:21};
 float stepD=(cutHi-cutLo)/float(N);
 float dither=jitter(gl_FragCoord.xy);
 float jittered=(.13+.74*dither)*stepD;
 float dist=cutLo+jittered;
 for(int j=0;j<N;j++){
    vec3 p=eyeAt+ray*dist;
    float sigma=densityAt(p,clock,around);
    if(sigma>.00008){
      float vis=sunAccess(p,3.55);
      float above=smoothstep(3.,14.,p.y-.067*p.z);
      float transStep=exp(-sigma*stepD);
      float sky=.56+.171*above+.22*vis;
      vec3 source=skylight*sky+beam*(.051+.425*above+.26*halo)*(.045+.955*vis);
      source+=.016*day*vec3(1.,.80,.69);
      L+=trans*(1.-transStep)*source;
      trans*=transStep;
      if(trans<.019)break;
    }
    dist+=stepD;
 }
 // Backlit crowns have crisp, warm edges. Deep fill remains cool.
 if(dz>.015&&eyeAt.y>2.6){
    vec3 pos=eyeAt+ray*farD;
    float k=smoothstep(4.8,10.,pos.z)*smoothstep(2.6,7.,eyeAt.y)*smoothstep(1.85,7.4,pos.y-.083*(pos.z-8.))*direct;
    if(k>.001){
      float q=sunAccess(pos,2.2);
      raw*=mix(vec3(1.),mix(vec3(.73,.8,.91),vec3(1.19,1.095,1.025),q),k);
    }
 }
 vec3 integrated=raw*trans+L;
 // Gentle exposure compensation as the camera leaves the shade.
 float bias=around*morning;
 vec3 tone=pow(max(vec3(.001),integrated),vec3(1.18,1.163,1.12));
 return mix(integrated,tone*vec3(1.17,1.177,1.145),bias);
}`;
