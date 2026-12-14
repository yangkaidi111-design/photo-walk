'use strict';
const T=THREE,V=T.Vector3,C=T.Color, {max,min,cos,sin,exp,PI,hypot,abs,pow,sqrt,floor,atan2}=Math;
const sat=x=>Math.min(1,Math.max(0,x)), clamp=(x,a,b)=>max(a,min(x,b)), mix=(a,b,t)=>a+(b-a)*t, S=x=>sat(x)**2*(3-2*sat(x)), sm=(a,b,x)=>S((x-a)/(b-a)), damp=(a,b,k,dt)=>mix(a,b,1-exp(-k*dt)),turn=(a,b)=>atan2(sin(b-a),cos(b-a));
let seed=282998;const R=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rand=(a,b)=>mix(a,b,R()), q=id=>document.getElementById(id);
const renderMode=location.search.includes('render'), touch=matchMedia('(pointer:coarse)').matches;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(59,9/16,.035,4600),renderer=new T.WebGLRenderer({canvas:q('gl'),antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor(0x597cab);
scene.fog=new T.FogExp2(0xcdd8eb,.008);

const hemisphere=new T.HemisphereLight(0xdceaff,0xb5bdd5,2.1);
const sunLight=new T.DirectionalLight(0xffedd5,1.85);
const bounce=new T.DirectionalLight(0xbdcbea,.12);
sunLight.castShadow=true;
const shadowSide=renderMode?3072:touch?1536:2048;
sunLight.shadow.mapSize.set(shadowSide,shadowSide);
Object.assign(sunLight.shadow.camera,{left:-8.6,right:8.6,top:8.6,bottom:-8.6,near:.4,far:51});
sunLight.shadow.bias=-.00015;sunLight.shadow.normalBias=.007;
sunLight.target.position.set(0,0,3);scene.add(sunLight.target);
bounce.position.set(0,2,5);scene.add(hemisphere,sunLight,bounce);
function loadPic(name){return new Promise((ok,fail)=>{let img=new Image();img.onload=()=>ok(img);img.onerror=fail;img.src=assets[WINTER.key[name]]})}
function texture(img){let tx=new T.Texture(img);tx.flipY=false;tx.anisotropy=4;tx.needsUpdate=true;return tx}
let u={};function param(k,v){return u[k]={value:v}}
param('tm',0);param('night',0);param('haze',0);param('sunny',0);param('northern',0);param('rose',0);param('warm',0);
for(let k of ['lower','upper','snowTint','groundShade','slopeTint','mistColor'])param(k,new V());
let now=0,mode=0, lighting=[1,0,0,0,0,0], terrain,wood,poster,film=false;
// One exposure model per sky. Colours at columns 2 and 3 are sampled
// from lit and shadowed snow. Sky and reflected snow are the only fills.
const lights=[
 ['f6baa1','7a86ac','eadceb','96a8d2','adb9df','e0dded','d0dcff','b8c7ec',2.42,'ffbc89',1.02,0,.025,.28,0,0,1],
 ['e2e6ec','afbcd0','e3ecfc','acbedb','b4c0d5','ccd9ea','e1edff','ccd9eb',2.27,'fff1df',.14,0,1,0,0,0,0],
 ['fff4db','5793d2','fff0dd','8aa6d2','d8dfe7','e7edf6','bcd6ff','bfd4f2',2.18,'ffd19c',3.06,0,.04,1,0,0,0],
 ['ffb29c','614f91','f1cee0','8c96c7','adb1d4','f1d3e4','c7d6ff','b8bceb',2.04,'ffa184',.65,0,.05,.15,0,1,0],
 ['4a5b97','0c2356','7797cc','3b598d','46618d','6281bd','91b1ef','637fbc',1.43,'b8c8ff',.29,1,0,.05,0,0,0],
 ['263c70','041235','51729b','233d65','344a76','5879aa','88abed','7896c8',1.45,'a8def8',1.12,1,0,.04,1,0,0]
];
function rgb(hex){return [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255)}
for(const f of lights)for(let i of [0,1,2,3,4,5])f[i]=new V(...rgb(f[i]));
for(const f of lights)for(let i of [6,7,9])f[i]=new C('#'+f[i]);
let tint0=new C(),tint1=new C(),tint2=new C();
function weather(dt,instant=false){
 const grip=film&&now>=32.13&&now<=44.29?window.dragProgress(now-8,modeCuts,.91):window.liveSunDrag;
 let total=0;for(let i=0;i<6;i++){lighting[i]=typeof grip==='number'?Math.max(0,1-Math.abs(WINTER.ids.indexOf(i)-grip)):instant?+(mode===i):damp(lighting[i],+(mode===i),2.65,dt);total+=lighting[i]}
 const num=j=>lights.reduce((v,l,i)=>v+l[j]*lighting[i]/total,0);
 const col=(v,j)=>{v.setRGB(0,0,0);for(let i=0;i<6;i++){const a=lights[i][j],w=lighting[i]/total;v.r+=a.r*w;v.g+=a.g*w;v.b+=a.b*w}};
 ['lower','upper','snowTint','groundShade','slopeTint','mistColor'].forEach((k,j)=>{let v=u[k].value;v.set(0,0,0);for(let i=0;i<6;i++)v.addScaledVector(lights[i][j],lighting[i]/total)});
 ['night','haze','sunny','northern','rose','warm'].forEach((k,j)=>u[k].value=num(11+j));
 u.tm.value=now;let n=num(11),s=num(13),m=num(12),w=num(16);
 col(hemisphere.color,6);col(hemisphere.groundColor,7);hemisphere.intensity=num(8);col(sunLight.color,9);sunLight.intensity=num(10);sunLight.position.set(-.9-.25*s,.298+.087*s,-.78+.21*s).normalize().multiplyScalar(23).add(sunLight.target.position);
 bounce.color.copy(hemisphere.groundColor);bounce.intensity=.12+.07*(1.-n);
 scene.fog.color.fromArray(u.mistColor.value.toArray()).convertSRGBToLinear();scene.fog.density=.006+.015*m;
 if(u.lightWeights){u.lightWeights.value.set(lighting[0],lighting[1],lighting[2],lighting[3]);}
}
const noiseGL=`
float hash21(vec2 p){
 vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);
}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);}
float fb(vec2 p){return .54*gn(p)+.26*gn(p*2.09+13.)+.13*gn(p*4.21+61.)+.07*gn(p*9.2);}
float sq(float x){return x*x;}
float g(float x,float r){return exp(-sq(x/r));}`;
// Distant ridge, treeline, clearing, two ranks of houses and nearer crowns.
// A single uninterrupted mesh keeps the thin twigs on the skyline intact.
function buildLandscape(morning,blue,day,polar){
 param('polarTex',texture(polar));
 param('dawnTex',texture(morning));param('duskTex',texture(blue));param('dayTex',texture(day));
 param('lightWeights',new T.Vector4(1,0,0,0));
 const geo=new T.PlaneGeometry(1,1,546,222),attr=geo.attributes.position,uv=geo.attributes.uv;
 for(let i=0;i<attr.count;i++){
   const a=(uv.getX(i)-.5)*2*PI,y=(1-uv.getY(i))*3.98-1.48;
   const r=2200-989*sm(.34,.594,y)-419*sm(.59,.70,y)-142*sm(.76,.831,y)-539*sm(.83,1.02,y)-68*sm(1.02,1.4,y);
   const angle=.498-.82*y-.223*sm(.853,1.17,y);
   const l=r*max(.008,cos(angle));
   attr.setXYZ(i,l*sin(a),r*sin(angle),-l*cos(a));uv.setXY(i,a,y)
 }
 const material=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,depthWrite:false,
 vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 coord;uniform sampler2D dawnTex,duskTex,dayTex,polarTex;
 uniform float night,tm,haze,sunny,northern,rose,warm;uniform vec4 lightWeights;
 ${noiseGL}

 // Reconstruct the original detail on magnified slopes. Bilinear pairs
 // combine the middle taps of the separable cubic kernel. The outer taps
 // are limited in luminance to keep halos off the roofs and dark branches.
 const vec2 platePx=vec2(1./${morning.width}.,1./${morning.height}.);
 vec3 samplePlate(sampler2D tex,vec2 p,float zoom){
   vec3 base=texture2D(tex,p).rgb;
   if(zoom<.0001)return base;
   vec2 xy=p/platePx-.5;
   vec2 f=fract(xy),z=1.-f,o=(floor(xy)+.5)*platePx;
   vec2 a=-.5*f*z*z,d=-.5*z*f*f;
   vec2 c=f*f*(3.-2.*f)+.5*f*z*z;
   vec2 b=1.-a-d;
   vec2 m=o+platePx*c/b;
   // Continuous, symmetric tap positions avoid tiny moving seams.
   vec2 support=platePx*(1.15+1.4*f*z);
   vec2 left=m-support,right=m+support;
   vec3 C=texture2D(tex,m,-6.).rgb;
   vec3 L=texture2D(tex,vec2(left.x,m.y),-6.).rgb;
   vec3 R=texture2D(tex,vec2(right.x,m.y),-6.).rgb;
   vec3 T=texture2D(tex,vec2(m.x,left.y),-6.).rgb;
   vec3 B=texture2D(tex,vec2(m.x,right.y),-6.).rgb;
   vec3 hi=a.x*(L-C)+d.x*(R-C)+a.y*(T-C)+d.y*(B-C);
   vec3 detail=C-.25*(L+R+T+B);
   const vec3 lum=vec3(.25,.65,.10);
   float crisp=dot(hi*.96+detail*.225,lum);
   float cap=.041+.032*smoothstep(.1,.6,dot(base,lum));
   crisp=crisp*inversesqrt(1.+crisp*crisp/(cap*cap));
   return mix(base,max(vec3(0.),C+crisp),zoom);
 }

 float warmLight(vec3 rgb){
   return max(0.,rgb.r-1.10*rgb.b)*smoothstep(.21,.56,rgb.r);
 }
 float star(vec2 uv, float s){
   vec2 t=uv*s;vec2 c=floor(t);
   float a=hash21(c*2.1);
   return smoothstep(.993,1.,a)*g(length(fract(t)-vec2(hash21(c+.82),hash21(c*.53))),.14);
 }
 // The reverse view is unpopulated. Reconstruct its high range, birch
 // valley and conifer slope from three disjoint, uninhabited bands.
 // Directional noise is sampled on the unit circle to close the azimuth.
 vec3 alpinePlate(vec2 p){
   vec3 dawn=texture2D(dawnTex,p).rgb;
   vec3 day=texture2D(dayTex,p).rgb;
   vec3 blue=texture2D(duskTex,p).rgb;
   vec3 polar=texture2D(polarTex,p).rgb;
   float ribbon=1.-smoothstep(.270,.322,p.y);
   if(northern>.0001&&ribbon>.001){
     float t=tm*.39;
     vec2 slip=vec2(.012*sin(8.*p.x+t*.57),.008*sin(p.x*22.+t)+.004*sin(p.x*46.-1.31*t));
     vec3 wave=texture2D(polarTex,p+slip*ribbon,1.41).rgb;
     vec3 fixedGlow=texture2D(polarTex,p,1.41).rgb;
     float green=smoothstep(.005,.105,max(fixedGlow.g-fixedGlow.b,wave.g-wave.b));
     polar+=ribbon*green*(wave-fixedGlow+vec3(.48,.95,.74)*max(0.,wave.g-wave.r)*(.15+.11*sin(28.*p.x-1.56*t)));
   }
   vec3 grey=mix(dawn,day,.395);
   grey=mix(grey,vec3(dot(grey,vec3(.27,.59,.14))),.36)*vec3(.975,1.,1.035);
   grey=mix(grey,vec3(.782,.831,.91),.11+.22*(1.-smoothstep(.299,.39,p.y)));
   vec3 after=mix(dawn,blue,.30)*vec3(1.084,.919,1.003);
   after+=vec3(.072,.026,.057)*(1.-smoothstep(.24,.43,p.y));
   float sunward=smoothstep(.022,.285,day.r-dawn.r)*smoothstep(-.125,.127,day.r-day.b)*smoothstep(.316,.38,p.y);
   dawn+=sunward*vec3(.132,.066,.023);
   dawn+=smoothstep(.32,.86,dawn.r)*(1.-smoothstep(.30,.36,p.y))*vec3(.105,.081,.009)*(1.-dawn);
   return dawn*lightWeights.x+grey*lightWeights.y+day*lightWeights.z+after*lightWeights.w+
          blue*max(0.,night-northern)+polar*vec3(1.02,1.035,1.055)*northern;
 }
 vec3 uninhabited(float a,float y){
   vec2 d=vec2(sin(a),cos(a));
   float k=smoothstep(.52,.92,abs(a));
   float broad=fb(3.45*d+vec2(4.,1.));
   float ranges=fb(9.3*d+13.);
   float rise=.023+.048*sin(a*3.+.54)+.061*(broad-.5)+.019*(ranges-.5);
   float line=rise+.002*(fb(d*37.)-.5);
   float xx=.5+.493*sin(2.*a+.102*sin(4.*a+.22)+.047*cos(7.*a));
   float yy=y+k*line*(.06+.94*smoothstep(.175,.314,y));
   float ty=yy<.0?.001+.082*(1.-exp(11.*yy)):max(.001,yy);
   vec3 col=alpinePlate(vec2(xx,min(ty,.572)));
   vec3 air=mix(vec3(.851,.809,.837),vec3(.806,.861,.935),haze);
   air=mix(air,vec3(.958,.883,.789),sunny);
   air=mix(air,vec3(.928,.687,.766),rose);
   air=mix(air,mix(vec3(.316,.427,.656),vec3(.239,.352,.502),northern),night);
   if(yy>.427){
     float run=.5+.488*sin(3.*a+.54+.13*cos(a*5.));
     float low=y+.028*sin(5.*a+1.)+.039*(ranges-.5);
     float fine=fb(d*171.+11.);
     float slopes=.514+.057*sin((low-.527)*13.4);
     vec3 birch=alpinePlate(vec2(run,slopes));
     float distanceFog=g(low-.543+.024*(fine-.5),.06);
     col=mix(col,birch,smoothstep(.427,.568,yy+.01*(fine-.5)));
     col=mix(col,air,(.093+.21*haze)*smoothstep(.427,.595,yy)+distanceFog*(.12+.15*haze));
   }
   float fr=y-.617+.064*sin(4.*a-1.)+.069*(broad-.5)+.08*(ranges-.5);
   fr+=.028*(fb(d*42.+7.)-.5)+.026*(fb(d*287.+3.)-.5);
   if(fr>-.074){
     // Crossfade two staggered strips, hiding the cut inside each strip.
     float u=a*.795774715+.15*sin(2.*a);
     float x1=fract(u),x2=fract(u+.5);
     float c1=smoothstep(.045,.399,min(x1,1.-x1));
     float v=5.1*(y-.61)+.051*sin(7.*a)+.095*(ranges-.5);
     float y1=fract(v),y2=fract(v+.5);
     float c2=smoothstep(.045,.399,min(y1,1.-y1));
     vec3 row1=mix(alpinePlate(vec2(.019+.962*x2,.888+.109*y1)),alpinePlate(vec2(.019+.962*x1,.888+.109*y1)),c1);
     vec3 row2=mix(alpinePlate(vec2(.019+.962*fract(x2+.24),.888+.109*y2)),alpinePlate(vec2(.019+.962*fract(x1+.24),.888+.109*y2)),smoothstep(.045,.399,abs(fract(x2+.24)-.5)));
     vec3 pine=mix(row2,row1,c2);
     float fog=.054+(.21+.44*haze)*(1.-smoothstep(-.061,.17,fr));
     fog+=.077*(fb(17.*d+vec2(13.*y-.012*tm,22.*y))-.5);
     pine=mix(pine,air,clamp(fog,.015,.8));
     col=mix(col,pine,smoothstep(-.074,.046,fr));
   }
   float cloud=fb(d*7.+vec2(.009*tm,25.*y));
   col=mix(col,air,g(y-.563+.055*(cloud-.5),.07)*(.072+.29*haze));
   col+=vec3(1.,.61,.33)*g(yy-.381,.08)*(.046*warm+.035*rose+.019*sunny)*(1.-col);
   vec3 peaks=max(vec3(.0),col-.898);
   col=min(col,vec3(.898))+.102*(1.-exp(-peaks/.102));
   if(y<.0){
     vec3 high=mix(vec3(.27,.34,.55),vec3(.5,.63,.72),lightWeights.y);
     high=mix(high,vec3(.16,.34,.585),lightWeights.z);
     high=mix(high,mix(vec3(.017,.045,.139),vec3(.016,.04,.078),northern),night);
     col=mix(col,high,1.-exp(4.4*y));
   }
   if(y>.99)col*=.61+.39*(1.-smoothstep(.99,1.57,y));
   if(y<.35&&night>.001)col+=night*(star(vec2(d.x,y),323.)+.5*star(vec2(d.y,y)+vec2(1.35,1.),651.))*.39*(1.-smoothstep(.22,.32,y));
   return col;
 }
 void main(){
 float a=coord.x,y=coord.y;
 float A=abs(a);
 if(A>=.61){gl_FragColor=vec4(pow(max(uninhabited(a,y),vec3(.0)),vec3(2.2)),1.);return;}
 // Extra breadth at the sides of the panorama, behind the real foreground trees.
 float x=.5+sign(a)*mix(.812*A,.498*sin(1.53*A+.57),smoothstep(.43,.62,A));
 float ty=clamp(y,.001,.999);
 if(y>1.)ty=1.-.114*abs(sin((y-1.)*8.75));
 if(y<0.)ty=.001+.082*(1.-exp(11.*y));
 vec2 p=vec2(x,ty);

 // Input plates share one measured crop and pixel grid.
 float magnification=max(length(dFdx(p)/platePx),length(dFdy(p)/platePx));
 float sharpen=(1.-smoothstep(.65,1.08,magnification))*smoothstep(.266,.365,ty);
 vec2 daylight=vec2(0.),evening=vec2(0.),north=vec2(0.);
 vec3 dawn=samplePlate(dawnTex,p,sharpen);
 vec3 blue=samplePlate(duskTex,p+evening*platePx,sharpen*.88);
 vec3 day=samplePlate(dayTex,p+daylight*platePx,sharpen);
 vec3 polar=samplePlate(polarTex,p+north*platePx,sharpen*.93);

 // The aurora shifts independently of the stars and of the frozen ridge.
 // Subtract a low-pass copy of the static green emission, then reintegrate
 // the wind-advected emission at the same exposure.
 float curtain=1.-smoothstep(.270,.338,ty);
 if(northern>.0001&&curtain>.001){
   float s=tm*.39;
   vec2 np=p+north*platePx;
   float fold=.45*sin(x*22.+s)+.29*sin(x*46.-1.31*s)+.24*sin(x*14.+.72*s+ty*6.);
   vec2 slip=vec2(.012*sin(8.*x+s*.57)+.006*sin(24.*x+.92*s),.014*fold);
   vec3 fix=texture2D(polarTex,np,1.41).rgb;
   vec3 wave=texture2D(polarTex,np+slip*curtain,1.41).rgb;
   float green=smoothstep(.005,.105,max(fix.g-fix.b,wave.g-wave.b));
   float ribs=gn(vec2(122.*x-34.*ty+s*.74,s*.36+x*5.));
   float flutter=.10*sin(28.*x-1.56*s)+.11*sin(x*9.+s*.85)+.137*(ribs-.5);
   polar+=(wave-fix)*curtain*green*.985;
   polar+=curtain*green*max(0.,wave.g-wave.r)*(.143+flutter)*vec3(.54,.99,.79);
 }
 // Preserve the supplied lighting and avoid projecting location-specific windows.
 float lamps=0.,halo=0.;
 vec3 lampTint=vec3(1.,.61,.255);
 float lampPhase=.95+.046*sin(3.1+21.*x+tm*.31);
 blue+=lampTint*(.95*lamps+.44*halo)*lampPhase;
 polar+=lampTint*(.106*lamps+.49*halo)*lampPhase;
 blue=mix(blue,polar*vec3(1.02,1.035,1.055),clamp(northern/max(.0001,night),0.,1.));
 float highs=1.-smoothstep(.299,.39,y);
 // Pearly morning bank of fog only in the low ground, below the birches.
 float tiny=fb(vec2(x*29.-tm*.011,y*91.+.014*tm));
 float wide=fb(vec2(x*10.+.006*tm,y*33.));

 // The clear-weather exposure provides the mask for the eastern light:
 // actual sunlit branches, snowbanks and ridgeline receive alpenglow.
 // The distant solar disc remains hidden behind the mountain.
 float dawnLift=.72+.22*cos((tm-20.15)*.221)+.06*cos(tm*.31);
 float mainland=smoothstep(.315,.377,y)*(1.-smoothstep(.831,.926,y));
 float ridgeLight=smoothstep(.022,.285,day.r-dawn.r)*smoothstep(-.125,.127,day.r-day.b);
 float gold=ridgeLight*mainland*dawnLift;
 float glen=x-.425*(y-.346);
 float flank=g(glen-.36,.199);
 float shaftPattern=fb(vec2(glen*36.+.061*tm,2.*y+4.2));
 float gap=.19+.65*smoothstep(.30,.705,shaftPattern)+.16*gn(vec2(glen*96.+.063*tm,y*1.74));
 float beam=flank*gap*g(y-.495,.170)*smoothstep(.338,.405,y);
 float opening=smoothstep(.15,.895,fb(vec2(79.*glen+.043*tm,2.4*y+16.)));
 float brokenSun=(.34+.66*opening)*smoothstep(.30,.86,shaftPattern);
 float refracted=g(glen-.39,.153)*g(y-.482,.123)*smoothstep(.348,.421,y);
 float filteredSun=brokenSun*refracted;
 vec3 dawnSun=dawn+gold*vec3(.174,.076,.016)*(.44+.48*gap+.30*flank);
 dawnSun+=vec3(1.,.64,.32)*(.155*beam+.132*filteredSun+.077*flank*g(y-.367,.048))*dawnLift*(1.-.71*dawn);
 float warmClouds=smoothstep(.32,.86,dawn.r)*(1.-smoothstep(.30,.36,y));
 dawnSun+=warmClouds*vec3(.118,.094,.009)*dawnLift*(1.-dawnSun);
 dawnSun+=vec3(1.,.54,.16)*(.38*lamps+.21*halo)*(1.-dawn*.80);
 // A moving bank below the birches follows the dip in the snowfield.
 // Its top sits behind the closer trunks. Its ragged edge breaks up
 // against the two distinct levels of houses in front.
 float curls=fb(vec2(49.*x-.044*tm,147.*y+.033*tm+4.*wide));
 float ripple=.041*(wide-.5)+.033*(tiny-.5)+.011*(curls-.5);
 float breath=(.35+.42*wide+.40*tiny+.26*curls);
 float bank=g(y-.541+ripple+.018*sin(8.*x-.2),.021+.016*wide);
 float lowerBank=g(y-.673+.68*ripple+.014*sin(10.*x+1.),.022+.021*tiny);
 float lane=g(y-.745+.47*ripple+.017*sin(10.*x),.014+.018*wide);
 float firs=g(y-.825+ripple+.045*cos(x*9.-1.),.025+.016*tiny);
 float skyArea=.009*g(y-.459,.115);
 float layers=(.169*bank+.237*lowerBank+.134*lane+.086*firs)*breath;
 float breakLight=clamp(.10+.45*flank+.39*gap+.18*gold,0.,1.);
 vec3 scatter=mix(vec3(.724,.803,.918),vec3(1.,.809,.682),breakLight*dawnLift);
 dawnSun=mix(dawnSun,scatter,(layers+skyArea)*(.64+.62*dawnLift));
 vec3 grey=mix(dawn,day,.395);
 grey=mix(grey,vec3(dot(grey,vec3(.27,.59,.14))),.36)*vec3(.975,1.,1.035);
 grey=mix(grey,vec3(.782,.831,.91),.11+.22*highs);
 float m=.31*bank+.45*lowerBank+.25*lane+.208*firs+.17*g(y-.683+ripple,.113);
 vec3 glacial=mix(vec3(.819,.883,.965),vec3(1.,.888,.811),.075+.46*beam+.18*gap);
 grey=mix(grey,glacial*(.896+.14*tiny+.07*curls),clamp(m*(.65+.84*wide),0.,.83));
 grey+=vec3(.116,.071,.039)*(beam+filteredSun)+lampTint*(.19*lamps+.14*halo);
 day=mix(day,vec3(.989,.929,.855),layers*.355);
 day+=vec3(.097,.066,.024)*(beam+filteredSun)*(1.-day);
 vec3 after=mix(dawn,blue,.30)*vec3(1.084,.919,1.003);
 after+=vec3(.072,.026,.057)*(1.-smoothstep(.24,.43,y));
 after+=gold*vec3(.15,.047,.051)+lampTint*(.36*lamps+.17*halo);
 after=mix(after,vec3(.92,.67,.76),.68*layers);
 vec3 ice=mix(vec3(.435,.539,.797),vec3(.304,.47,.634),northern);
 blue=mix(blue,ice,layers*.24);
 float coldReflection=(.5+.5*sin(17.*x-.34*tm))*northern;
 blue+=vec3(.005,.028,.022)*coldReflection*g(y-.379,.043)*smoothstep(.21,.52,blue.b);
 vec3 col=dawnSun*lightWeights.x+grey*lightWeights.y+day*lightWeights.z+after*lightWeights.w+blue*night;
 // Photographic highlight shoulder, per channel, only for bright sun.
 vec3 peaks=max(vec3(.0),col-.898);
 col=min(col,vec3(.898))+.102*(1.-exp(-peaks/.102));
 if(y<.0){
   vec3 high=mix(vec3(.27,.34,.55),vec3(.5,.63,.72),lightWeights.y);
   high=mix(high,vec3(.16,.34,.585),lightWeights.z);
   high=mix(high,mix(vec3(.017,.045,.139),vec3(.016,.04,.078),northern),night);
   col=mix(col,high,1.-exp(4.4*y));
 }
 if(y>.99)col*=.61+.39*(1.-smoothstep(.99,1.57,y));
 if(y<.35&&night>.001)col+=night*(star(coord,323.)+.5*star(coord+vec2(1.35,1.),651.))*.39*(1.-smoothstep(.22,.32,y));
 if(A>.473)col=mix(col,uninhabited(a,y),smoothstep(.473,.61,A));
 gl_FragColor=vec4(pow(max(col,vec3(.0)),vec3(2.2)),1.);
 }`});
 const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;mesh.renderOrder=-99;scene.add(mesh)
}
