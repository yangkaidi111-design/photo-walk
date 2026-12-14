let beauty,screenPass,screenCam,focus=2.58,sf=1,steam=[];
function glass(){
 const w=renderer.domElement.width,h=renderer.domElement.height;
 const texDepth=new T.DepthTexture(w,h,T.UnsignedIntType);
 beauty=new T.WebGLRenderTarget(w,h,{depthTexture:texDepth,samples:renderer.capabilities.isWebGL2?(touch?2:4):0,type:T.UnsignedByteType});
 beauty.texture.colorSpace=T.SRGBColorSpace;
 screenPass=new T.Scene();screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const fx=new T.ShaderMaterial({uniforms:{...fogKit(),cabinDepth:{value:null},cabinSun:{value:new T.Matrix4()},localOffset:{value:overlook},img:{value:beauty.texture},dep:{value:texDepth},sz:{value:new T.Vector2(w,h)},focal:{value:focus},T0:{value:0},amount:{value:0},drone:{value:0},motion:{value:new T.Matrix4()},n:u.night},
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform sampler2D img,dep;uniform float focal,T0,amount,n;uniform vec2 sz;uniform mat4 motion;uniform float drone;
 float jitter(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711,.00584))));}
 float invZ(vec2 p){return (1.-texture2D(dep,p).r)/.035+.00022;}
 ${rayFogGL}
 ${hamletGL}
 void main(){
   float z=invZ(v),f=1./focal;
   float cutoff=abs(f-z);
   float radius=clamp(.27+amount*cutoff*2.15,.27,3.3);
   vec2 px=vec2(1.,.5625)/max(840.,sz.x*.72);;
   vec3 c=texture2D(img,v).rgb,ac=c*1.9;
   float weight=1.9;
   vec2 axis=vec2(0.,1.);
   float oc=0.;
   for(int i=0;i<20;i++){
     float r=sqrt((float(i)+.25)/20.);
     vec2 d=r*px*axis;
     vec2 st=v+d*radius;
     float dz=invZ(st);
     vec3 s=texture2D(img,st).rgb;
     float wt=(1.-.45*r*r)*(1.-.9*smoothstep(.05,.18,dz-z));
     ac+=s*wt;weight+=wt;
     if(i<12&&z>.025) {
       float zd=invZ(v+d*(9.+19.*z));
       float diff=(zd-z)/(z*z+.00001);
       oc+=smoothstep(.001,.055,diff)*(1.-smoothstep(.055,.23,diff));
     }
     axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
   }
   c=ac/weight;
   if(drone>.0){
     vec4 past=motion*vec4(v*2.-1.,texture2D(dep,v).r*2.-1.,1.);
     vec2 delta=.5*past.xy/past.w+.5-v;
     float pixels=length(delta*sz);
     delta*=min(1.,.022*sz.x/max(.01,pixels));
     if(pixels>.8){
       vec3 sum=vec3(0.);
       for(int j=0;j<14;j++){
          float t=(float(j)+.5)/14.-.5;
          sum+=texture2D(img,clamp(v+t*delta,vec2(.001),vec2(.999))).rgb;
       }
       c=mix(c,sum/14.,smoothstep(.8,4.,pixels)*.875);
     }
   }
   c*=1.-min(oc/12.,.45)*.59;
   if(drone>.0&&tripTime<7.74){
      float ridge=smoothstep(6.72,7.74,tripTime);
      vec3 village=hamletAir(c,z);
      if(ridge>0.)c=mix(village,volume(c,z),ridge);else c=village;
   }else c=volume(c,z);
   c=pow(max(c,vec3(.0002)),vec3(.454545));
   float l=dot(c,vec3(.24,.64,.12));c=mix(vec3(l),c,1.025);
   c=vec3(.009,.011,.016)+pow(c,vec3(1.015))*.99;
   c*=1.-.21*pow(dot(v-.5,v-.5),1.19);
   c+=(jitter(gl_FragCoord.xy+floor(T0*24.))-.5)*.009;
   gl_FragColor=vec4(c,1.);
 }`});
 screenPass.add(new T.Mesh(new T.PlaneGeometry(2,2),fx));
}
function lens(instant=false){
 if(!beauty){glass()}
 let w=renderer.domElement.width,h=renderer.domElement.height;
 if(w!==beauty.width||h!==beauty.height)beauty.setSize(w,h);
 const target=shutterVP?clamp((cam.position.y-1.7)*.82+2.5,2.1,38):mix(24,1.74,sm(.51,1.25,-player.pitch));focus=instant?target:damp(focus,target,10,.033);
 let un=screenPass.children[0].material.uniforms;
 un.sz.value.set(w,h);un.focal.value=focus;un.T0.value=now;un.amount.value=.37;un.drone.value=shutterVP?1:0;if(shutterVP)un.motion.value.copy(shutterVP);
 cam.updateMatrixWorld();un.eyeAt.value.copy(cam.position);
 un.eyeRay.value.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse);
 un.tripTime.value=airSolo?now-soloStart:film?now-flightIn:-100;
 un.filmClock.value=airSolo?now-soloStart+flightIn:now;
 renderer.setRenderTarget(beauty);
 if(shutterVP){onApproach(un)}else{renderer.render(scene,cam)}
 renderer.setRenderTarget(null);renderer.render(screenPass,screenCam)
}
