// One continuous camera in village coordinates, crossing onto the overlook
// before braking at eye height. t, E, up, S, pitch, yaw, roll, field of view.
const waypoints=[
 [-1,33,101,67,-43,17,0,58],
 [0,24,91,54,-51.75,21,1,64],
 [1.3,8,72,35,-63,25,7,66],
 [2.8,-11.2,44,10,-72,7,2,68],
 [3.95,-16.67,24,-12,-53,-19,-9,70],
 [5.03,-8.3,13.4,-33,-29,-25,-5,72],
 [5.88,-.45,11.25,-52,-4,-3.4,4,69],
 [6.52,-.14,19.55,-70.2,19,3.3,3.2,68],
 [7.05,-1.42,32.17,-87.13,24.3,2.6,-1.8,66],
 [7.55,-2.87,40.01,-102.42,10.8,-2.6,-3.2,68],
 [7.97,-3.26,42.30,-113.31,-6.78,-16.55,-2.6,70],
 [8.39,-3.42,41.44,-119.35,-13.55,-51.6,-5.3,72],
 [8.80,-2.16,40.49,-122.36,-14.17,-101.72,-4.75,72],
 [9.26,-1.64,39.73,-122.33,-12.56,-152.7,-2.27,67],
 [9.69,-2.22,38.82,-120.97,-7.31,-176.31,.22,59.67],
 [10,-2.48,38.61,-120.53,-5.84417,-180,0,57.5],
 [10.5,-2.48,38.61,-120.53,-5.84417,-180,0,57.5]
];
function flightPath(s){
 const P=waypoints;let i=1,last=P.length-2;
 while(i<last-1&&s>P[i+1][0])i++;
 const a=P[i-1],b=P[i],c=P[i+1],d=P[i+2],dur=c[0]-b[0],t=sat((s-b[0])/dur),m=t*t*(3-2*t);
 const f=k=>mix(b[k],c[k],m)+t*(1-t)*dur*((1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(i===last-1?0:(d[k]-b[k])/(d[0]-b[0])));
 cam.position.set(f(1),f(2),f(3)).sub(overlook).multiply(invertHill);
 const dk=sm(8.85,10,s);
 cam.position.y+=dk*heightAt(landingX,landingZ);
 cam.rotation.set(f(4)*PI/180,PI+f(5)*PI/180,f(6)*PI/180,'YXZ');
 cam.fov=f(7);
 // An interactive flight returns to the actual observer, including crouch,
 // zoom and heading. During the film the landing pose seeds the walk.
 if(airSolo&&soloCam){
  const shift=sm(8.58,10,s);
  cam.position.x+=shift*(soloCam.pos.x-landingX);cam.position.z+=shift*(soloCam.pos.z-landingZ);
  cam.position.y+=shift*(soloCam.pos.y-1.61-heightAt(landingX,landingZ));
  cam.quaternion.slerp(soloCam.rot,sm(8.79,10,s));cam.fov=mix(cam.fov,soloCam.fov,shift)
 }
 cam.updateProjectionMatrix()
}
let airSolo=false,soloStart=0,soloCam=null,shutterVP=null;
function glideExposure(t){
 flightPath(max(0,t-(.010-.0047*sm(7.74,8.47,t)*(1-sm(9.12,9.82,t)))));cam.updateMatrixWorld();
 shutterVP=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
 flightPath(t);cam.updateMatrixWorld();
 shutterVP.multiply(cam.matrixWorld).multiply(cam.projectionMatrixInverse);
}
function flyFromSnow(){
 if(film)return;
 wake();Object.keys(controls).forEach(k=>controls[k]=false);joy.x=joy.y=0;
 soloStart=now;airSolo=true;soloCam={pos:cam.position.clone(),rot:cam.quaternion.clone(),fov:cam.fov};
 toggleHud(true);q('recover').hidden=true;q('exitfilm').hidden=false;
}
function flyEnd(){
 airSolo=false;shutterVP=null;toggleHud(false);q('exitfilm').hidden=true;
 if(soloCam){cam.position.copy(soloCam.pos);cam.quaternion.copy(soloCam.rot);cam.fov=soloCam.fov;cam.updateProjectionMatrix()}
 soloCam=null;audio.leaveFilm?.(mode)
}
function soloFrame(){
 const seconds=now-soloStart;
 if(seconds>=flightLength){flyEnd();return}
 if(!soloCam.played){sound('fly');soloCam.played=true}
 glideExposure(seconds)
}
