// Timed first-person path. The same controller drives the offline film and the in-app guided walk.
const modeCuts=WINTER.ids.length===6?[26.04,28.08,30.25,32.42,34.68]:
 Array.from({length:WINTER.ids.length-1},(_,i)=>WINTER.ids.length===2?30.25:26.04+i*8.64/(WINTER.ids.length-2));
let beforeTour,backFrame,shoot,overlay,plate,liveStart=0,cut=0;
const sequence=[...(typeof introSounds==='undefined'?[]:introSounds),[flightIn,'fly'],[24.02,'click'],[27.17,'click'],[29.8,'shutter'],...(globalThis.sliderSounds?.(modeCuts)||[]),...(WINTER.ending==='album'?[[46.08,'shutter'],[48.85,'uiAlbum']]:[])].sort((a,b)=>a[0]-b[0]);
function startFilm(){
 if(film)return;
 if(!renderMode)beforeTour={mask:trace.getImageData(0,0,res,res),tracks:trail.slice(),fresh,now};
 trace.drawImage(initialCover,0,0);trail.length=0;trackMat.needsUpdate=true;bits.length=0;
 home();film=true;now=0;cut=0;events.length=0;player.phase=.69;
 liveStart=mode;mode=0;if(!renderMode)audio.enterFilm?.();weather(0,true);fresh=false;q('snow').classList.remove('on');
 overlay=document.createElement('canvas');
 overlay.width=renderMode?Math.max(1080,renderer.domElement.width):1080;
 overlay.height=overlay.width*16/9;
 const density=overlay.width/1080;
 overlay.style='position:absolute;inset:0;z-index:2;pointer-events:none';
 q('app').appendChild(overlay);shoot=overlay.getContext('2d');shoot.scale(density,density);toggleHud(true);q('recover').hidden=true;q('exitfilm').hidden=renderMode;
 if(renderMode){backFrame=document.createElement('canvas');backFrame.width=renderer.domElement.width;backFrame.height=renderer.domElement.height;plate=backFrame.getContext('2d',{alpha:false})}
}
function finishFilm(){if(!film)return;film=false;shutterVP=null;overlay.remove();toggleHud(false);q('exitfilm').hidden=true;home();mode=liveStart;audio.leaveFilm?.(mode);weather(0,true);Object.keys(controls).forEach(k=>controls[k]=false);now=0;
 if(beforeTour){
  trace.putImageData(beforeTour.mask,0,0);trackMat.needsUpdate=true;
  trail.splice(0,trail.length,...beforeTour.tracks);bits.length=0;
  now=beforeTour.now;fresh=beforeTour.fresh;q('snow').classList.toggle('on',!!fresh);
  beforeTour=null;
 }
}
function direct(t,dt){
 for(;cut<sequence.length&&sequence[cut][0]<=t;cut++)sound(sequence[cut][1]);
 shutterVP=null;const clock=t,flyTime=t-flightIn;
 const landed=clock>=goingHome;
 // Ease out of flight, give the viewer a beat, then start to walk.
 t=landed?(clock<20.2 ? mix(4.43,12.20,(clock-goingHome)/(20.2-goingHome)):clock-8):4.2;
 const p=player,oldX=p.x,oldZ=p.z;
 const m=(a,b)=>sm(a,b,t);
 let walk=false;
 function camera(x,z,a,b,h,f){Object.assign(p,{x,z,yaw:a,pitch:b,eye:h,fov:f})}
 let index=0;
 // A continuous eye-height path. Step sounds and footprints are driven by distance.
 const a=m(4.43,9.55),back=m(9.61,12.46),ahead=m(12.64,16.28);
 const lower=m(8.99,10.71),raise=m(12.20,13.86),sit=m(15.99,17.1)-m(19.02,20.42);
 const turnRight=m(12.62,16.45),lean=m(15.18,19.81),pan=m(18.09,21.79);
 const retreat=m(22.66,25.61),v=m(24.1,35.9),last=m(34.76,40.5);
 const x=(landed?landingX:.812)+(.445-landingX)*a-.28*back-.865*ahead+.78*retreat+.12*v;
 const z=(landed?landingZ:-.18)+(4.4-landingZ)*a+1.51*back-4.88*ahead+2.14*retreat;
 const angle=.014*m(5,7)-.018*m(7,9)-.107*back+.298*raise-.23*turnRight-.19*lean+.333*pan-.052*retreat-.119*v+.155*last;
 const pitch=(landed?landingPitch:.027)-.012*m(4.72,9.35)-.922*lower+.057*back+.680*raise+.135*turnRight-.065*sit+.201*pan-.105*retreat+.076*v+.107*last;
 const height=1.61-.08*lower+.06*raise-.655*sit-.055*v;
 const fov=(landed?landingFov:40)+.5*m(4.45,8.72)+7*lower-8*raise-8*lean-8*pan+14*retreat-3.33*v+5.35*last;
 const gaze=slopeView(clock);
 const look=m(11.03,12.63)*(1-m(12.63,14.12));
 const lift=.147*(m(16.36,19.43)-m(19.55,22.18))+.165*(m(33.94,36.55)-m(36.85,38.44));
 camera(x,z,angle+gaze.yaw+look*.077,pitch+look*.305+lift+gaze.pitch,height,fov-5.2*look);
 walk=t>4.43&&t<25.61;
 index=t<16.35?0:t<23.56?1:WINTER.ids[Math.round(window.dragProgress(t,modeCuts,.91))];
 fresh=t>=13.3&&t<18.67;
 if(index!==mode)toMode(index);
 const delta=hypot(p.x-oldX,p.z-oldZ);
 if(delta<.19&&walk)step(p.x-oldX,p.z-oldZ,false,dt);
 else step(0,0,false,dt);
 setCamera();
 if(flyTime>=0&&flyTime<flightLength)glideExposure(flyTime);else if(landed)cam.rotation.z+=gaze.roll;

}
function paintFilm(t){
 const k=shoot,W=1080,H=1920;
 k.clearRect(0,0,W,H);
 k.save();k.imageSmoothingEnabled=true;k.imageSmoothingQuality='high';
 if(t<4.76)paintOpening(k,t);
 if(t>=4.20&&t<5.73&&typeof paintScan==='function')paintScan(k,t,W,H);
 if(t>=5.45&&t<9.22){
   k.save();k.globalAlpha=sm(5.45,5.93,t)*(1-sm(8.74,9.22,t));
   k.font='500 30px "PingFang SC",system-ui,sans-serif';k.textAlign='center';k.fillStyle='#fff';
   k.shadowColor='#08101f';k.shadowBlur=7;k.shadowOffsetY=2;k.fillText('三维雪村  ·  模拟飞行',540,1714);
   k.restore()
 }
 if(t>=goingHome)paintWalk(k,t<20.2?mix(4.43,12.20,(t-goingHome)/(20.2-goingHome)):t-8);
 k.restore();
 if(t>=50&&!renderMode)finishFilm()
}
window.movieFrame=function(t,dt=1/30,draw=true,clean=false){
 now=t;
 direct(t,dt);weather(dt);refreshSnow(dt);drift(dt);
 if(!draw)return;
 lens();plate.drawImage(q('gl'),0,0,backFrame.width,backFrame.height);if(!clean){paintFilm(t);plate.drawImage(overlay,0,0,backFrame.width,backFrame.height)}
 return backFrame.toDataURL('image/jpeg',.971).slice(23)
}
