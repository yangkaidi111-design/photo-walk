const controls={},audio=createSound(),events=[],player={x:.49,z:4.40,yaw:0,pitch:-.133,bob:0,velocity:0,phase:.56,tracking:0,side:0,tilt:0,balance:1,eye:1.59,fov:61,sit:false},joy={x:0,y:0},view={yaw:0,pitch:-.133};
let fovWanted=61,walkLevel=1,seatReturn=null,camDepth=.5;
const sound=(type,...args)=>{
 if(film||renderMode){let ev={t:now,type};if(type==='step'){ev.depth=args[0];ev.run=args[1];ev.backward=args[2];ev.leg=args[3]}else if(type==='mode')ev.i=args[0];events.push(ev)}
 if(!renderMode)audio[type](...args)
};
window.albumEvents=events;
function toMode(i){if(WINTER.ids.includes(i)&&i!==mode){mode=i;sound('mode',i)}}
function mobileSize(){
 const w=q('app').getBoundingClientRect().width;
 const x=renderMode?clamp(Math.round((Number(new URLSearchParams(location.search).get('w'))||1080)/9)*9,180,2160):clamp(Math.floor(w*devicePixelRatio/9)*9,touch?405:576,touch?720:1170);
 renderer.setSize(x,x*16/9,false);cam.aspect=9/16;cam.updateProjectionMatrix()
}
function slide(p,x,z){[x,z]=timberGate(p,x,z);p.x=clamp(x,-5.95,5.95);p.z=clamp(z,-2.62,9)}
function step(dx,dz,run,dt){
 const p=player,dist=hypot(dx,dz),going=dist>1e-5,deep=depthAt(p.x,p.z);
 p.velocity=damp(p.velocity,going?1:0,going?13:8.8,dt);
 const backward=dx*sin(p.yaw)+dz*cos(p.yaw)>0;
 const stride=(run?.812:backward?.543:.64)*mix(1.03,.85,deep);
 let o=p.phase;p.phase+=dist/stride;
 if(floor(p.phase)>floor(o)&&going){
  // Foot position follows the stride. The boot points with the body, including on S.
  const leg=floor(p.phase)%2===0?1:-1,travel=atan2(-dx,-dz);
  const bearing=travel+(backward?PI:0),body=p.yaw+.72*clamp(turn(bearing,p.yaw),-.54,.54);
  const s=.106+.007*sin(1.94*floor(p.phase)),reach=backward?.113:.147;
  const px=p.x+leg*s*cos(body)-sin(travel)*reach,pz=p.z-leg*s*sin(body)-cos(travel)*reach;
  const toe=body-leg*.084+.017*sin(1.67*floor(p.phase));
  press(px,pz,toe,leg,deep);sound('step',deep,run,backward,leg);puff(px,heightAt(px,pz)+.014,pz,run?18:6);camDepth=deep;
 }
 let ph=p.phase%1,wave=sin(ph*PI),sink=gauss((ph-.108)/.149)+gauss((ph-1.108)/.149);
 const amp=(.041+.057*camDepth)*(run?1.32:1)*walkLevel;
 p.bob=damp(p.bob,p.velocity*amp*(.37*wave-.85*sink-.12+.12*sin(p.phase*4.71)),24,dt);
 p.side=sin(p.phase*PI+.89)*.037*p.velocity*walkLevel;
 p.tilt=p.velocity*(.009+.01*deep)*sin(PI*p.phase+.58)*walkLevel;
}
function setCamera(y=player.eye){
 const p=player;
 cam.position.set(p.x+cos(p.yaw)*p.side,heightAt(p.x,p.z)+y+p.bob,p.z-sin(p.yaw)*p.side);
 cam.rotation.order='YXZ';cam.rotation.set(p.pitch+p.bob*.112,p.yaw,p.tilt,'YXZ');cam.fov=p.fov;cam.updateProjectionMatrix();
}
function controlWalk(dt){
 const p=player;let x=(+!!controls.KeyD)-(+!!controls.KeyA)+joy.x,z=(+!!controls.KeyS)-(+!!controls.KeyW)+joy.y;
 if(controls.ArrowLeft)view.yaw+=dt*1.13;if(controls.ArrowRight)view.yaw-=dt*1.13;if(controls.ArrowUp)view.pitch+=dt*.94;if(controls.ArrowDown)view.pitch-=dt*.94;
 let vl=hypot(x,z),ox=p.x,oz=p.z,run=!!(controls.ShiftLeft||controls.ShiftRight||controls.run);
 if(vl>.05){
   if(p.sit)standUp();
   let v=(run?2.67:1.21)*dt*(1-.29*depthAt(p.x,p.z))/max(vl,1);
   const dx=(x*cos(p.yaw)+z*sin(p.yaw))*v,dz=(-x*sin(p.yaw)+z*cos(p.yaw))*v;

   slide(p,p.x+dx,p.z+dz);
 }
 const eyeTarget=p.sit?.94:1.59;
 view.pitch=clamp(view.pitch,-1.45,1.26);
 p.pitch=damp(p.pitch,view.pitch,13,dt);p.yaw=damp(p.yaw,view.yaw,14,dt);
 p.eye=damp(p.eye,eyeTarget,5.5,dt);p.fov=damp(p.fov,fovWanted,6,dt);
 step(p.x-ox,p.z-oz,run,dt);setCamera()
}
function standUp(){player.sit=false;seatReturn=null}
function seat(){
 if(player.sit)standUp();else player.sit=true;
 sound('click')
}
function frame(dt){
 now+=dt;shutterVP=null;if(airSolo)soloFrame();else if(film)direct(now,dt);else controlWalk(dt);
 weather(dt);refreshSnow(dt);drift(dt);
 lens();if(film)paintFilm(now);
 if(window.paintHUD)window.paintHUD()
}
