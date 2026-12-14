// The two terrain tiles have different local origins. They use one projection
// and one depth attachment. The rising slope hides the edge of the village.
const overlook=new T.Vector3(-1.8,37,-119);
const invertHill=new T.Vector3(-1,1,-1);
const upstream=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
const flightIn=4.80,flightLength=10,goingHome=flightIn+flightLength;
const landingX=.68,landingZ=1.53,landingPitch=-.102,landingFov=57.5;
function onApproach(un){
 const t=un.tripTime.value;
 if(t<7.77){
   const pos=cam.position.clone(),rot=cam.quaternion.clone();
   cam.position.multiply(invertHill).add(overlook);cam.quaternion.premultiply(upstream);
   cam.updateMatrixWorld();renderHamlet(un);
   cam.position.copy(pos);cam.quaternion.copy(rot);cam.updateMatrixWorld();
 }
 if(t>=2.78){
   const shared=t<7.77;
   const skyLayer=scene.children.find(o=>o.renderOrder===-99);
   const oldClear=renderer.autoClear;
   if(shared){renderer.autoClear=false;skyLayer.visible=false}
   renderer.render(scene,cam);
   renderer.autoClear=oldClear;skyLayer.visible=true;
 }
}
function slopeView(t){
 // Eye saccades lead the head a little. The horizon rolls with the head,
 // not with the placement of the foot. Negative yaw looks to the right.
 const m=(a,b)=>sm(a,b,t);
 const left=m(14.91,15.88)-m(16.15,17.58);
 const right=m(16.32,17.55)-m(17.70,18.51);
 const left2=m(20.18,21.91)-m(22.24,24.63);
 const right2=m(22.84,25.39)-m(26.87,29.57);
 const horizon=.011*sin((t-15.)*4.2)+.008*sin((t-14.6)*1.77);
 const neck=.018*(m(15.05,15.95)-m(16.16,17.4))-.019*(m(16.51,17.63)-m(17.78,18.63));
 const ease=m(14.8,15.32)*(1-m(30.14,31.66));
 return {yaw:.118*left-.131*right+.072*left2-.056*right2+ease*horizon*.54,
   pitch:.072*left+.034*right+.006*ease*sin((t-15)*2.75),
   roll:neck+.012*left2-.014*right2+.0045*ease*sin((t-15.52)*3.78)}
}

// Spruces rooted on the face below the lookout. The uppermost tips remain
// below the line from the viewing ledge to the cabins in the valley.
function uphillTrees(){
 let r=0x95aa35;const rand=()=>((r=Math.imul(1664525,r)+1013904223>>>0)/4294967296);
 const stems=[];
 for(let i=0;i<2380;i++){
   const x=(rand()-.5)*95,z=-8.6-29.5*rand(),y=heightAt(x,z);
   const top=1.43-.396*hypot(x*.84,z-3.1)-4.7*rand()+.8*sin(x*.75+z*.23);
   const h=min(top-y,4.2+rand()*16.83);
   if(h<1.61||Math.abs(x)<3&&z<-33||stems.some(t=>(x-t.x)**2+(z-t.z)**2<4.94))continue;
   stems.push({x,y:y-.24,z,h,pine:rand()>.15,id:stems.length});
 }
 for(let i=0;i<850;i++){
  const x=rand()*36-18,z=-4.55-12.2*rand(),y=heightAt(x,z);
  const target=.92-.354*hypot(x*.71,z-3.1)+.47*cos(.86*x)-rand()*1.04;
  const h=min(target-y,1.8+rand()*4.5);
  if(h<.55||stems.some(t=>(x-t.x)**2+(z-t.z)**2<1.44))continue;
  stems.push({x,y:y-.11,z,h,pine:rand()>.38,id:stems.length});
 }
 const grove=buildVillageTrees(scene,stems);
 grove.name='Spruce stairs below the viewpoint';
 grove.userData.stems=stems;
 const backdrop=wood.getObjectByName('Downhill spruce canopy');
 if(backdrop)backdrop.visible=false;
 snowBarrier();
}
// Low timber windbreak on both shoulders of the lookout. The walking trail
// and the view straight down the valley stay open.
function snowBarrier(){
 const g=new T.Group(),v=new V(0,1,0),grain=new T.MeshStandardMaterial({color:0x6c4c3c,roughness:.86});
 const snow=new T.MeshLambertMaterial({color:0xebe9f0}),end=new T.MeshStandardMaterial({color:0x48362d});
 function line(a,b,r,mat){
   const mesh=new T.Mesh(new T.CylinderGeometry(r,r*1.065,a.distanceTo(b),9),mat);
   mesh.position.lerpVectors(a,b,.5);
   mesh.quaternion.setFromUnitVectors(v,b.clone().sub(a).normalize());
   mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);
 }
 function top(a){
   const b=new T.Mesh(new T.SphereGeometry(.16,11,8),snow);
   b.position.copy(a);b.scale.set(1,.58,1.05);b.receiveShadow=true;g.add(b)
 }
 for(let s of [-1,1]){
  let p=null;
  for(const [i,[dx,z]] of [[2.6,8.26],[4.44,8],[6.12,7.54],[6.25,5.43],[6.38,3.24],[6.52,1.18],[6.72,-.97]].entries()){
    const x=dx*s,y=heightAt(x,z),h=y+.94+.061*sin(i*11+s);
    const a=new V(x+.043*sin(i+1),h,z);
    line(new V(x,y-.42,z),a,.121,grain);top(a);
    if(p){
     for(const dy of [.216,.58]){
      const l=p.clone(),r=a.clone();l.y-=dy;r.y-=dy;line(l,r,.071,grain);
      if(dy<.3){l.y+=.079;r.y+=.079;line(l,r,.067,snow)}
     }
    }
    p=a
  }
 }
 g.name='Timber snow guard';scene.add(g);
}
// The end posts leave an opening at the trailhead.
function timberGate(p,x,z){
 const x1=abs(x),s=x<0?-1:1;
 if(x1>2.34&&z>7.94-(x1-2.57)*.19){
   if(abs(p.x)<=2.34&&p.z>7.96)x=s*2.34;
   else z=7.94-(x1-2.57)*.19;
 }
 if(z>4.6&&abs(x)>5.8)x=s*5.8;
 return [x,z]
}
