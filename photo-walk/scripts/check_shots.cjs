#!/usr/bin/env node
'use strict';
// One camera by default. Only an explicitly marked cut starts a new path.
const fs=require('node:fs');
const FPS=30;
const air=new Set(['high','top','orbit','dive','fpv']);
const ground=new Set(['walk','look','interact']);
const landing=new Set(['land','landing','touchdown']);
const frame=t=>Math.ceil(t*FPS-1e-8);
const round=v=>Math.round(v*1000)/1000;
function requireThat(condition,message){if(!condition)throw new Error(message)}
function validatePlan(plan,duration,route=plan?.route){
 requireThat(Number.isFinite(duration)&&duration>0&&Number.isSafeInteger(Math.round(duration*FPS)),'缺少有效片长。');
 requireThat(plan&&['aerial','mixed','indoor','ground'].includes(route)&&plan.route===route,'albumPlan.route 应与 albumRoute 一致，可选 aerial、mixed、indoor、ground。');
 requireThat(typeof plan.fpv==='boolean'&&typeof plan.intro==='boolean','fpv 和 intro 必须明确填 true 或 false。');
 const omit=plan.introOptOut===true,pending=plan.introPending===true;
 requireThat(Number(plan.intro)+Number(omit)+Number(pending)===1,
  '完整展示片默认含片头。仅用户明确不要时可填 intro:false, introOptOut:true。准备外接片头的中间文件请标注 introPending:true。');
 requireThat(Array.isArray(plan.shots)&&plan.shots.length,'请按用户选择填写 shots 镜头数组。');
 requireThat(plan.viewSupport===undefined||['continuous','limited'].includes(plan.viewSupport),'viewSupport 请选择 continuous 或 limited。');
 if(plan.scenes!==undefined)requireThat(Array.isArray(plan.scenes)&&plan.scenes.length>=2&&plan.scenes.every(x=>typeof x==='string'&&x.trim())&&new Set(plan.scenes.map(x=>x.trim())).size>=2,'所选光景至少需两种不同状态。');
 let last=0,airborne=false;
 const shots=plan.shots.map((shot,i)=>{
  const {kind,start,end}=shot||{},tag='第 '+(i+1)+' 镜';
  requireThat(kind==='light'||kind==='land'||air.has(kind)||ground.has(kind),tag+'类型无效。');
  requireThat(Number.isFinite(start)&&Number.isFinite(end)&&start>=last&&start<end&&end<=duration+1e-8,tag+'时间须按顺序排列，不重叠且在片长内。');
  last=end;
  requireThat(shot.cutBefore===undefined||typeof shot.cutBefore==='boolean',tag+' cutBefore 必须是布尔值。');
  const cutBefore=shot.cutBefore===true;
  const plateId=shot.plateId;
  requireThat(plateId===undefined||(typeof plateId==='string'&&plateId.trim()===plateId&&plateId.length>0),tag+'底图编号 plateId 无效。');
  if(plan.viewSupport==='limited'&&air.has(kind))requireThat(plateId,tag+'视角依据有限，请为航空镜头标注底图编号 plateId。');
  requireThat(!cutBefore||i>0,'首段前没有分镜交界，请移除 cutBefore。');
  if(cutBefore)airborne=false;
  if(route==='mixed'&&airborne&&ground.has(kind))
   throw Error(tag+'从空中连续进入地面需已选的 land 段。若用户选择直接切镜，在对应段标明 cutBefore。');
  if(air.has(kind))airborne=true;
  if(kind==='land')airborne=false;
  requireThat(kind!=='land'||route==='mixed',tag+'仅组合路线 mixed 可选择落地镜头。');
  requireThat(route!=='aerial'||!ground.has(kind),tag+'纯航拍不含地面镜头。');
  requireThat(!['ground','indoor'].includes(route)||!air.has(kind),tag+'室内和地面路线不含航拍，请按选择使用 mixed。');
  requireThat(kind!=='fpv'||plan.fpv,tag+'未选择 FPV，请移除 fpv 镜头。');
  const first=frame(start),stop=Math.min(frame(end),Math.round(duration*FPS));
  const camera=air.has(kind)||kind==='walk'||kind==='land'||route==='aerial';
  requireThat(stop-first>=(kind==='dive'?4:['orbit','land'].includes(kind)?3:camera&&kind!=='light'?2:1),tag+'可供检查的帧数不足。');
  return {kind,start,end,first,stop,camera,cutBefore,plateId,recordStart:first};
 });
 if(plan.intro)requireThat(shots[0].first>=129,'片头需要预留至少 4.3 秒，之后接本地建模和镜头。');
 if(plan.viewSupport==='limited'){
  const top=new Set(shots.filter(s=>s.kind==='top').map(s=>s.plateId));
  requireThat(!shots.some(s=>air.has(s.kind)&&s.kind!=='top'&&top.has(s.plateId)),'视角依据有限，正俯须有独立底图。');
 }
 // Even static scenes need actual readings on both sides of a continuous join.
 for(let i=1;i<shots.length;i++){
  const a=shots[i-1],b=shots[i];
  if(!b.cutBefore&&!b.plateId)b.plateId=a.plateId;
  if(a.plateId&&b.plateId&&a.plateId!==b.plateId)requireThat(b.cutBefore,'底图改变时须按确认方案标记 cutBefore，禁止强行拉伸过渡。');
  if(b.cutBefore)continue;
  a.camera=b.camera=true;
  b.recordStart=a.stop;
 }
 requireThat(!plan.fpv||shots.some(s=>s.kind==='fpv'),'选择了 FPV，请明确标出 fpv 时段。');
 requireThat(route!=='aerial'||shots.some(s=>air.has(s.kind)),'纯航拍需要至少一个飞行镜头。');
 return shots;
}

// Convert Three.js YXZ Euler angles to a world quaternion. This avoids false
// jumps at ±180° yaw and when a top-down camera swaps yaw and roll.
function orientation(p){
 const r=Math.PI/360,x=p.pitch*r,y=(p.yaw??0)*r,z=p.roll*r;
 const cx=Math.cos(x),cy=Math.cos(y),cz=Math.cos(z),sx=Math.sin(x),sy=Math.sin(y),sz=Math.sin(z);
 return [sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz];
}
function rotateBy([x,y,z,w],[a,b,c,d]){
 return [x*d+w*a+y*c-z*b,y*d+w*b+z*a-x*c,z*d+w*c+x*b-y*a,w*d-x*a-y*b-z*c];
}
const angle=(p,q)=>2*Math.acos(Math.min(1,Math.abs(p.reduce((s,v,k)=>s+v*q[k],0))))*180/Math.PI;
const diff=(p,q)=>p.map((v,k)=>v-q[k]);
const displacement=(a,b)=>[b.x-a.x,b.y-a.y,b.z-a.z];
// Compare an outlier with motion on the same continuous path. A sustained
// fast dive can cover many metres per frame without producing a discontinuity.
function pathLimits(rows,shots){
 const cuts=new Set(shots.filter(s=>s.cutBefore).map(s=>s.first));
 const steps=new Map(),changes=new Map();
 for(const [i,b] of rows){
  const a=rows.get(i-1);
  if(!a||cuts.has(i))continue;
  const v=displacement(a,b);steps.set(i,v);
  if(steps.has(i-1))changes.set(i,Math.hypot(...diff(v,steps.get(i-1))));
 }
 function localMotion(i,isChange){
  const nearby=[];
  for(const sign of [-1,1])for(let j=1;j<=4;j++){
   const k=i+j*sign;
   if(isChange?!changes.has(k):!steps.has(k))break;
   nearby.push(isChange?changes.get(k):Math.hypot(...steps.get(k)));
  }
  nearby.sort((a,b)=>a-b);
  // Preserve a sustained acceleration that tapers off on one side. Discard
  // the two largest neighbouring changes so a single bad position cannot
  // excuse its own spike through the second difference on adjacent frames.
  if(isChange)return nearby.length>=3?nearby[nearby.length-3]:0;
  return nearby.length>=3?nearby[Math.floor((nearby.length-1)/2)]:0;
 }
 return {
  step(i,flying){
   const p=rows.get(i),q=rows.get(i-1);
   const base=flying?Math.max(6,.025*Math.min(p.clearance??p.y,q.clearance??q.y)):6;
   return Math.max(base,2.5*localMotion(i,false));
  },
  change(i,flying,step){
   return Math.max((flying ? .04 : .015)+.15*step,2.5*localMotion(i,true));
  }
 };
}
function motion(a,b){
 const [x,y,z,w]=orientation(a),rot=rotateBy(orientation(b),[-x,-y,-z,w]);
 const delta=displacement(a,b);
 return {delta,step:Math.hypot(...delta),rot,turn:angle(rot,[0,0,0,1]),zoom:b.fov-a.fov};
}
function inspectJoins(shots,rows,route,limits,errors,warnings){
 const joins=[];
 let incomplete=false;
 for(let k=1;k<shots.length;k++){
  const a=shots[k-1],b=shots[k],tag='第 '+k+'→'+(k+1)+' 段';
  const item={t:b.start,cutBefore:b.cutBefore};joins.push(item);
  if(b.cutBefore)continue;
  const flying=route==='aerial'||[a,b].some(s=>air.has(s.kind)||s.kind==='land');
  const violations=new Set();
  let prev=null,velocity=null,peak=0,turn=0,zoom=0,change=0;
  // Include two adjacent steps on either side, and all intervening frames.
  const start=Math.max(a.first,a.stop-3),stop=Math.min(b.stop,b.first+3);
  for(let i=start;i<stop;i++){
   const p=rows.get(i);
   if(!p){violations.add('交界或间隙缺少逐帧相机记录');break}
   if(route==='aerial'&&(p.clearance??p.y)<=.1)violations.add('航拍余高不足');
   if(p.yaw===undefined)incomplete=true;
   if(prev){
    if((prev.yaw===undefined)!==(p.yaw===undefined))violations.add('yaw 记录不完整');
    const v=motion(prev,p);
    peak=Math.max(peak,v.step);turn=Math.max(turn,v.turn);zoom=Math.max(zoom,Math.abs(v.zoom));
    if(v.step>limits.step(i,flying)+1e-8)violations.add('位置跳变');
    if(v.turn>5+1e-8)violations.add('朝向跳变');
    if(Math.abs(v.zoom)>1.5+1e-8)violations.add('视场角跳变');
    if(velocity){
     const dv=Math.hypot(...diff(v.delta,velocity.delta));
     change=Math.max(change,dv);
     if(dv>limits.change(i,flying,Math.max(v.step,velocity.step))+1e-8)violations.add('移动速度或方向突变');
     if(angle(v.rot,velocity.rot)>.5+.1*Math.max(v.turn,velocity.turn)+1e-8)violations.add('转动速度突变');
     if(Math.abs(v.zoom-velocity.zoom)>.25+.1*Math.max(Math.abs(v.zoom),Math.abs(velocity.zoom))+1e-8)violations.add('变焦速度突变');
    }
    velocity=v;
   }
   prev=p;
  }
  Object.assign(item,{fromFrame:start,toFrame:stop-1,maxStepM:round(peak),maxTurnDeg:round(turn),maxFovDeltaDeg:round(zoom),maxStepChangeM:round(change)});
  if(violations.size)errors.push(tag+'（'+b.start+' 秒）'+[...violations].join('、')+'。请用同一条平滑的相机路径衔接。');
 }
 if(incomplete)warnings.push('旧记录缺少 yaw，未完整验证水平转向。新工程请提供实际世界朝向。');
 return joins;
}

function checkShots(plan,samples,events,duration){
 const errors=[],warnings=[],metrics=[];
 let shots;
 try{shots=validatePlan(plan,duration)}catch(e){return {ok:false,errors:[e.message],warnings,metrics}}
 const bad=msg=>({ok:false,errors:[msg],warnings,metrics});
 if(!Array.isArray(events)||events.some(e=>!e||typeof e.type!=='string'||!e.type.trim()||!Number.isFinite(e.t)||e.t<0||e.t>duration))
  return bad('事件须有有效的 type 和片内绝对秒数 t。');
 if(!Array.isArray(samples))return bad('相机记录应为数组。');
 const rows=new Map();
 let last=-1;
 for(const p of samples){
  if(!p||!['x','y','z','pitch','roll','fov','t'].every(key=>Number.isFinite(p[key]))||
    Math.abs(p.pitch)>90.0001||p.fov<=0||p.fov>=180||(p.clearance!==undefined&&!Number.isFinite(p.clearance))||
    (p.yaw!==undefined&&!Number.isFinite(p.yaw)))
    return bad('请检查相机世界位置、角度、视场、时间和余高数值。');
  const i=Math.round(p.t*FPS);
  if(p.t<0||p.t>=duration||i<=last||Math.abs(p.t*FPS-i)>.001)return bad('相机采样须按 30 fps 帧号严格递增，使用片内绝对秒数。');
  rows.set(i,p);last=i;
 }
 const limits=pathLimits(rows,shots);
 const joins=inspectJoins(shots,rows,plan.route,limits,errors,warnings);
 const inside=(e,s)=>e.t>=s.start&&e.t<s.end;
 const has=(s,...types)=>events.some(e=>inside(e,s)&&types.includes(e.type));
 const marked=(e,kind)=>shots.some(s=>s.kind===kind&&inside(e,s));
 if(events.some(e=>['step','footstep','walk'].includes(e.type)&&!marked(e,'walk')))
  errors.push('未选走路或步行事件超出 walk 时段。');
 if(events.some(e=>e.type==='fpv'&&!marked(e,'fpv')))errors.push('FPV 事件超出已选 fpv 时段。');
 if(events.some(e=>e.type==='interaction'&&!marked(e,'interact')))errors.push('未选互动或 interaction 事件超出 interact 时段。');
 if(events.some(e=>landing.has(e.type)&&!marked(e,'land')))
   errors.push(plan.route==='aerial'?'纯航拍不得包含落地事件。':'未选落地或落地事件超出 land 时段。');
 if(['ground','indoor'].includes(plan.route)&&events.some(e=>['fly','flight','aerial','dive'].includes(e.type)))errors.push('地面或室内路线出现飞行事件。');
 const lights=events.filter(e=>['light','mode'].includes(e.type));
 if(lights.some(e=>!marked(e,'light')))errors.push('未选换景或 light、mode 事件超出 light 时段。');
 if(plan.scenes){
   const actual=lights.sort((a,b)=>a.t-b.t).map(e=>e.name);
   if(JSON.stringify(actual)!==JSON.stringify(plan.scenes))errors.push('光景名称或顺序与选择不符。请从第一档起记录每次实际变化。');
 }
 let estimated=false;
 for(const [index,s] of shots.entries()){
  const {kind,first,stop,start,end}=s;
  const fail=msg=>errors.push('第 '+(index+1)+' 镜 '+kind+'（'+start+'–'+end+' 秒）'+msg);
  if(kind==='interact'&&!has(s,'interaction'))fail('缺少 interaction 事件。');
  if(kind==='land'&&!has(s,...landing))fail('缺少 land、landing 或 touchdown 落地事件。');
  if(kind==='light'&&!has(s,'mode','light'))fail('缺少 mode 或 light 事件。');
  if(kind==='walk'&&!has(s,'step','footstep'))fail('缺少落脚事件。');
  const points=[];
  for(let i=first;i<stop;i++)if(rows.has(i))points.push(rows.get(i));
  const summary={kind,start,end,samples:points.length};metrics.push(summary);
  if(!points.length&&!s.camera)continue;
  if(points.length!==stop-first){fail('相机读数缺帧。');continue}
  const a=points[0],b=points.at(-1);
  let travel=0,span=0,depart=0,minClear=Infinity,down=0,pitchMin=a.pitch;
  let jump=false;
  const flying=air.has(kind)||kind==='land'||plan.route==='aerial';
  for(let j=0;j<points.length;j++){
   const p=points[j],q=points[j-1];
   if(flying&&p.clearance===undefined)estimated=true;
   minClear=Math.min(minClear,p.clearance??p.y);
   span=Math.max(span,Math.hypot(p.x-a.x,p.z-a.z));
   travel=Math.max(travel,Math.hypot(p.x-a.x,p.z-a.z,p.y-a.y));
   pitchMin=Math.min(pitchMin,p.pitch);
   if(p.pitch<=(kind==='top'?-65:-15))down++;
   if(q){
    const v=motion(q,p);
    if(v.step>limits.step(first+j,flying)+1e-8||v.turn>5+1e-8||Math.abs(v.zoom)>1.5+1e-8)jump=true;
    if(j>1){
     const prev=displacement(points[j-2],q);
     const dv=Math.hypot(...diff(v.delta,prev));
     if(dv>limits.change(first+j,flying,Math.max(v.step,Math.hypot(...prev)))+1e-8)jump=true;
    }
   }
  }
  if(jump)fail('镜头内部相机跳变，请调整相机路径、姿态和视场角。');
  Object.assign(summary,{spanM:round(span),displacementM:round(travel),pitchMin:round(pitchMin)});
  if(flying){
   summary.minClearanceM=round(minClear);
   if(minClear<=.1)fail('镜头触地或余高不足，请检查地形或海面高度。');
  }
  if(['top','high'].includes(kind)){
   if(down*2<points.length)fail(kind==='top'?'缺少接近垂直的俯视。':'缺少俯视。');
   if(minClear<3)fail('高位镜头余高不足 3 米。');
   if(travel<.25)fail('没有可辨认的相机位移。');
  }
  if(kind==='orbit'){
   // Use the farthest point as the chord endpoint, even on a full circle.
   if(span>0){
    const z=points.find(p=>Math.hypot(p.x-a.x,p.z-a.z)===span);
    for(const p of points)depart=Math.max(depart,Math.abs((p.x-a.x)*(z.z-a.z)-(p.z-a.z)*(z.x-a.x))/span);
   }
   summary.crossTrackM=round(depart);
   if(span<.5||depart<.015)fail('未检测到水平弧线，直线或原地转头不能证明环绕。');
  }
  if(kind==='dive'){
   const steps=points.length-1,tail=Math.floor(steps*.8),w=Math.max(1,Math.round(steps*.12));
   const descent=i=>(points[i].y-points[i+w].y)*FPS/w;
   const entry=Math.max(0,descent(0)),ending=(points[tail].y-b.y)*FPS/(steps-tail);
   let peak=entry;
   for(let i=1;i+w<=tail;i++)peak=Math.max(peak,descent(i));
   Object.assign(summary,{dropM:round(a.y-b.y),entryDownMps:round(entry),peakDownMps:round(peak),endDownMps:round(ending)});
   if((a.clearance??a.y)<3||a.y-b.y<1.5||pitchMin>-20)fail('需从高位俯冲并明显下降。');
   if(peak<=0||peak+1e-8<1.1*entry)fail('俯冲缺少加速下扎，需从入俯冲前开始记录，下降速度至少提高 10%。');
   if(b.pitch<-35||b.pitch-pitchMin<10||ending>peak*.8)fail('尾段需减缓下降并抬头拉平。');
  }
  if(kind==='land'){
   // The camera settles at eye level. A cut to a ground shot has no land segment.
   const height=p=>p.clearance??p.y;
   const lastHeight=height(b),drop=height(a)-lastHeight;
   let peak=0,tail=0;
   const from=Math.floor((points.length-1)*.8);
   for(let j=1;j<points.length;j++){
    const delta=Math.abs(height(points[j-1])-height(points[j]));
    peak=Math.max(peak,delta);
    if(j>from)tail+=delta;
   }
   summary.clearanceDropM=round(drop);summary.endClearanceM=round(lastHeight);
   if(drop<.5||lastHeight>2.5)fail('落地需降低至少 0.5 米余高，最终停在离地不超过 2.5 米的观察高度。');
   if(tail/(points.length-1-from)>peak*.8)fail('落地末段应减速，避免匀速撞向地面。');
  }
  if(kind==='fpv'&&span<.5)fail('缺少穿越位移。');
  if(kind==='walk'&&span<.05)fail('已有步行声明但未发生水平移动。');
 }
 if(estimated)warnings.push('部分飞行帧缺少 clearance，仅按地面或海面 Y=0 估算。请对照实际地形核验。');
 return {ok:!errors.length,errors,warnings,metrics,joins};
}
module.exports={validatePlan,checkShots};
if(require.main===module){
 const args=process.argv.slice(2);
 if(args.length!==4||args.includes('--help')){
  console.log('用法  node scripts/check_shots.cjs plan.json camera.json events.json 片长秒数');
  if(!args.includes('--help'))process.exitCode=1;
 }else{
  try{
   const report=checkShots(...args.slice(0,3).map(f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))),Number(args[3]));
   console.log(JSON.stringify(report,null,2));
   if(!report.ok)process.exitCode=1;
  }catch{console.error('无法读取分镜、相机或事件 JSON。');process.exitCode=1}
 }
}
