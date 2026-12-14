#!/usr/bin/env node
'use strict';
// Validate camera samples from the rendered outdoor sequence. Position is
// measured in a single Y-up world, not in per-scene or camera coordinates.
const fs=require('node:fs');
const START=5.6, END=15, HZ=30;
const fields=['x','y','z','pitch','roll','fov'];
const rounded=n=>Math.round(n*1000)/1000;
const span=a=>Math.max(...a)-Math.min(...a);
const quantile=(a,q)=>[...a].sort((x,y)=>x-y)[Math.round(q*(a.length-1))];
const planar=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const angleDelta=(a,b)=>((b-a)%360+540)%360-180;
const enough=(n,limit)=>n>=limit-1e-7;

// Uniform times keep all durations independent of the source frame rate.
// At most one short partial frame may be missing on each boundary.
function resample(rows){
  const out=[];
  for(let i=0,j=0;i<=Math.round((END-START)*HZ);i++){
    const t=START+i/HZ;
    while(j+1<rows.length-1&&rows[j+1].t<t)j++;
    const a=rows[j],b=rows[j+1],u=Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t)));
    const row={t};
    for(const k of fields)row[k]=a[k]+(b[k]-a[k])*u;
    out.push(row);
  }
  return out;
}

// The input does not include terrain. Use a later sustained low point as
// a relative reference, so a world origin or a single spike cannot set height.
function overview(path){
  const low=[],n=path.length,half=4;
  for(let i=n-1;i>=0;i--){
    const h=path.slice(Math.max(0,i-half),Math.min(n,i+half+1)).map(s=>s.y);
    low[i]=Math.min(quantile(h,.5),low[i+1]??Infinity);
  }
  let run=0,highSeconds=0,drop=0,downSeconds=0,validDive=false;
  for(let i=0;i<=n;i++){
    if(i<n&&path[i].pitch<=-32&&enough(path[i].y-low[i],4)){
      run++;
      continue;
    }
    highSeconds=Math.max(highSeconds,(run-1)/HZ);
    if(run>=HZ+1){
      // A qualifying drop must start during this view, not in a separate
      // section before it. Measure descent on 0.2 s baselines.
      for(let a=i-run;a<i;a++){
        let falling=0,longest=0;
        const stop=Math.min(n-1,a+5.5*HZ);
        for(let b=a+6;b<=stop;b++){
          falling=enough(path[b-6].y-path[b].y,.2)?falling+1:0;
          longest=Math.max(longest,falling);
          const loss=path[a].y-path[b].y,seconds=(longest?longest+5:0)/HZ;
          // Report both measurements for the same descent. Prefer a
          // qualifying dive over a larger but discontinuous height change.
          const valid=enough(loss,7)&&enough(seconds,.8);
          if((valid&&!validDive)||(valid===validDive&&
            (loss>drop||(loss===drop&&seconds>downSeconds)))){
            validDive=valid;drop=loss;downSeconds=seconds;
          }
        }
      }
    }
    run=0;
  }
  return {highSeconds,drop,downSeconds,validDive};
}

// Return a report even on invalid input, so an exporter can retain the
// diagnostics alongside the trajectory before deciding whether to publish.
function checkFlight(samples){
  const errors=[],metrics={start:START,end:END};
  const reject=reason=>({ok:false,errors:[reason],metrics});
  if(!Array.isArray(samples)||samples.length<2)return reject('需要逐帧的相机轨迹 JSON 数组。单条 fly 事件不能证明飞行。');
  const rows=[];
  let previous=-Infinity,maxGap=0;
  for(const [index,s] of samples.entries()){
    const id='第 '+(index+1)+' 条样本';
    if(!Number.isFinite(s?.t))return reject(id+' 缺少有效秒数 t。');
    if(s.t<=previous)return reject(id+' 的时间未严格递增，请按渲染顺序记录。');
    previous=s.t;
    if(s.t<START-1e-7||s.t>END+1e-7)continue;
    const missing=fields.filter(k=>!Number.isFinite(s[k]));
    if(missing.length)return reject(id+' 缺少有效数值 '+missing.join('、')+'。请读取实际相机，不能用事件表代替。');
    if(Math.abs(s.pitch)>90.0001||s.fov<=0||s.fov>=180)
      return reject(id+' 的角度无效。pitch 应在 ±90° 内，俯视为负，fov 应大于 0° 且小于 180°。');
    const a=rows.at(-1);
    const row={t:s.t,x:s.x,y:s.y,z:s.z,pitch:s.pitch,roll:s.roll%360,fov:s.fov};
    if(a){
      const dt=s.t-a.t;
      maxGap=Math.max(maxGap,dt);
      if(dt>.100001)return reject('轨迹在 '+rounded(a.t)+' 至 '+rounded(s.t)+' 秒间缺帧。相邻样本最多间隔 0.1 秒。');
      row.roll=a.roll+angleDelta(a.roll,row.roll);
      if(distance(a,row)>.8+90*dt)return reject(rounded(s.t)+' 秒处相机位置跳变，请检查单位、切镜或局部坐标转换。');
      if(Math.max(Math.abs(a.pitch-row.pitch),Math.abs(a.roll-row.roll))>8+240*dt)
        return reject(rounded(s.t)+' 秒处相机姿态突变，请平滑俯仰与侧倾。');
    }
    rows.push(row);
  }
  metrics.samples=rows.length;
  if(rows.length<2||rows[0].t>START+.05||rows.at(-1).t<END-.05)
    return reject('轨迹须连续覆盖成片的 5.6 至 15.0 秒。请用绝对秒数逐帧记录，30 fps 对应帧号 168 至 450。');
  const path=resample(rows),n=path.length;
  const {highSeconds,drop,downSeconds,validDive}=overview(path);
  if(!enough(highSeconds,1))
    errors.push('持续高位俯瞰仅 '+rounded(highSeconds)+' 秒。需要俯角至少 32°，高于后续低点至少 4 米，并连续保持 1 秒。');
  else if(!validDive)
    errors.push('俯瞰段起算 5.5 秒内最大下降 '+rounded(drop)+' 米，持续下降 '+rounded(downSeconds)+' 秒。需要下降至少 7 米，其中连续至少 0.8 秒下降速度达到 1 米/秒。');

  // Use actual XZ separation instead of accumulating vibration or treating
  // a change in focal length as camera translation.
  let horizontal=0,passSeconds=0;
  const speeds=[];
  for(let i=0;i<n;i++){
    for(let j=0;j<i;j++)horizontal=Math.max(horizontal,planar(path[i],path[j]));
    if(i<6)continue;
    const a=path[i-6],b=path[i];
    speeds.push(distance(a,b)*5);
    if(enough(planar(a,b)*5,1.2))passSeconds+=1/HZ;
  }
  if(!enough(horizontal,9)||!enough(passSeconds,1.5))
    errors.push('水平跨度 '+rounded(horizontal)+' 米，明显平移 '+rounded(passSeconds)+' 秒。需要至少 9 米跨度，水平速度达到 1.2 米/秒的时间累计至少 1.5 秒。变焦不计位移。');

  // Trim the outer 5% of each angular channel. A steady horizon is fine
  // when pitch alone describes the dive and pull-out.
  const sweep=key=>{
    const a=path.map(p=>p[key]);return quantile(a,.95)-quantile(a,.05);
  };
  const attitude=Math.hypot(sweep('pitch'),sweep('roll'));
  if(!enough(attitude,14))errors.push('有效姿态变化仅 '+rounded(attitude)+'°。俯仰与侧倾变化的合成幅度需达到 14°，可单靠俯仰完成。');

  const tail=path.slice(-16);
  let landing=0;
  for(let i=1;i<tail.length;i++)landing+=distance(tail[i-1],tail[i])/.5;
  const cruise=quantile(speeds,.90),limit=Math.min(2.2,.5*cruise);
  if(landing>limit+1e-7)errors.push('末 0.5 秒均速 '+rounded(landing)+' 米/秒。请平滑减速至 '+rounded(limit)+' 米/秒以内，兼顾 2.2 米/秒上限及快速段速度的一半。');
  const settle=key=>span(tail.map(p=>p[key]));
  const pitch=settle('pitch'),roll=settle('roll'),fov=settle('fov');
  if(pitch>6.000001||roll>5.000001||fov>5.000001)
    errors.push('末 0.5 秒尚未稳定。俯仰波动 '+rounded(pitch)+'°、侧倾波动 '+rounded(roll)+'°、视场波动 '+rounded(fov)+'°，各自上限为 6°、5°、5°。');
  const values={maxGapS:maxGap,highViewS:highSeconds,dropM:drop,descentS:downSeconds,
    horizontalSpanM:horizontal,passS:passSeconds,attitudeDeg:attitude,
    speedP90Mps:cruise,landingMps:landing,landingLimitMps:limit,
    tailPitchDeg:pitch,tailRollDeg:roll,tailFovDeg:fov};
  for(const [k,v] of Object.entries(values))metrics[k]=rounded(v);
  return {ok:errors.length===0,errors,metrics};
}

module.exports={checkFlight};
if(require.main===module){
  const args=process.argv.slice(2);
  if(args.length!==1||args[0]==='--help'||args[0]==='-h'){
    console.log('用法  node scripts/check_flight.cjs camera.json\n输入为按时间递增的 [{t,x,y,z,pitch,roll,fov},…]。请用成片绝对秒数、米、度。Y 向上，俯视 pitch 为负。');
    if(args.length!==1)process.exitCode=1;
  }else{
    try{
      const raw=fs.readFileSync(args[0],'utf8').replace(/^\uFEFF/,'');
      const report=checkFlight(JSON.parse(raw));
      console.log(JSON.stringify(report,null,2));
      if(!report.ok)process.exitCode=1;
    }catch(error){
      console.error(error instanceof SyntaxError?'相机轨迹不是有效的 JSON 数组。':'无法读取轨迹文件。'+error.message);
      process.exitCode=1;
    }
  }
}
