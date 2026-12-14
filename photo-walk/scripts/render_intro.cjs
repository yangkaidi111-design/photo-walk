#!/usr/bin/env node
'use strict';
// Standalone opening for any location. This sends no requests and never changes a quota.
const fs=require('node:fs'),path=require('node:path'),{execFileSync:run}=require('node:child_process');
const {browser}=require('./local_browser.cjs'),readPhoto=require('../assets/winter/read-photo.cjs');
const assets=path.join(__dirname,'../assets'),ffmpeg=process.env.FFMPEG_PATH||'ffmpeg';
const io=(args)=>run(ffmpeg,['-v','error','-nostdin','-n',...args],{maxBuffer:12e6,windowsHide:true});
const insist=(ok,why)=>{if(!ok)throw Error(why)};
const stamps=[0,18,34,40,51,71,83,89,94,99,103,111,118,127,128];
// Inspect decoded pixels, not just script events or an intro:true flag.
function checkIntro(file,proof) {
 const select='select='+stamps.map(i=>'eq(n\\,'+i+')').join('+');
 const input=['-t','4.31','-i',file,'-an'];
 const raw=io([...input,'-vf',select+',scale=270:480:flags=area','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','pipe:1']);
 const step=270*480*3;
 insist(raw.length===step*stamps.length,'需要含完整片头的 30 fps 成片。');
 if(proof)io([...input,'-vf',select+',scale=216:384,tile=5x3','-frames:v','1','-q:v','2',proof]);
 const ratio=(n,x,y,w,h,pred)=>{
  let hits=0,off=stamps.indexOf(n)*step;
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
   let k=off+(j*270+i)*3;if(pred(raw[k],raw[k+1],raw[k+2],k))hits++;
  }
  return hits/(w*h);
 };
 const light=(r,g,b)=>Math.min(r,g,b)>225;
 const dark=(r,g,b)=>Math.max(r,g,b)<60;
 const blue=(r,g,b)=>b>145&&b-r>65&&g>60;
 const purple=(r,g,b)=>b>66&&b<213&&b-r>23&&r-g>13;
 const moved=(n,m,x,y,w,h)=>ratio(n,x,y,w,h,(r,g,b,k)=>{
   const q=k+(stamps.indexOf(m)-stamps.indexOf(n))*step;
   return Math.abs(r-raw[q])+Math.abs(g-raw[q+1])+Math.abs(b-raw[q+2])>70;
 });
 const report={
  album:ratio(0,0,0,270,78,dark),browse:moved(0,18,5,352,260,55),
  lift:moved(18,34,40,90,190,235),drop:moved(40,51,35,170,166,103),
  panel:ratio(51,18,126,230,191,light),typing:moved(51,71,18,256,220,33),
  blue:ratio(89,30,247,211,29,blue),drag:moved(89,99,30,246,211,30),
  full:ratio(103,184,247,44,28,purple),enter:moved(111,127,12,99,246,274)
 };
 // Earlier full demonstrations place the expanded control below the card.
 if(report.blue<.11&&ratio(89,30,362,211,40,blue)>.10){
  const extra=io(['-t','5.3','-i',file,'-an','-vf','select=eq(n\\,112)+eq(n\\,148),scale=270:480:flags=area','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','pipe:1']);
  insist(extra.length===2*step,'旧版长片头缺少进入场景的画面。');
  report.blue=ratio(89,30,363,211,43,blue);
  report.drag=moved(89,111,30,363,211,43);
  report.full=ratio(111,168,363,52,43,purple);
  report.enter=ratio(111,12,99,246,274,(r,g,b,k)=>{
   const j=k-stamps.indexOf(111)*step;
   return Math.abs(r-extra[j+step])+Math.abs(g-extra[j+step+1])+Math.abs(b-extra[j+step+2])>70;
  });
 }
 const min={album:.54,browse:.002,lift:.09,drop:.04,panel:.33,typing:.01,blue:.11,drag:.12,full:.14,enter:.1};
 const bad=Object.keys(min).filter(k=>report[k]<min[k]);
 if(proof)fs.writeFileSync(proof+'.json',JSON.stringify({fps:30,stamps,report,bad},null,2));
 insist(!bad.length,'片头画面不符合标准流程，请检查选图、拖入、输入、滑块拉满和发送。异常 '+bad.join(', '));
 return report;
}
async function render(config,out){
 const cfg=JSON.parse(fs.readFileSync(config,'utf8'));
 const {entry,extras=[],title='旅行相册',subtitle='我的照片',prompt='带我走进这张照片。',width=1080}=cfg;
 insist([540,720,1080,1440,2160].includes(width),'width 请选择 540、720、1080、1440 或 2160。');
 insist([entry,title,subtitle,prompt].every(v=>typeof v==='string'&&v.trim()),'请提供照片及非空标题、副标题和愿望。');
 insist(Array.isArray(extras)&&extras.length>=1&&extras.length<=4,'相册演示至少需两张照片，建议主图加 2–4 张不同角度的补图。');
 const photos=[...extras,entry].map((file,i)=>{
  const im=readPhoto(fs.readFileSync(path.resolve(path.dirname(config),file)),'照片 '+(i+1));
  return 'data:'+im.mime+';base64,'+im.data.toString('base64');
 });
 insist(new Set(photos).size===photos.length,'相册请使用不同的照片。');
 const inst=await browser().launch({headless:true,args:['--disable-background-networking','--disable-extensions']});
 const frames=path.join(out,'frames');fs.mkdirSync(frames);
 try{
  const p=await inst.newPage({offline:true,serviceWorkers:'block',acceptDownloads:false});
  await p.route('**/*',r=>r.abort());
  await p.evaluate(cfg=>{window.WINTER=cfg},{title,subtitle,prompt});
  const src=fs.readFileSync(path.join(assets,'winter/src/album.js'),'utf8');
  await p.addScriptTag({content:'const {PI,abs,min,max,sin}=Math,sat=x=>min(1,max(0,x)),sm=(a,b,t)=>{const u=sat((t-a)/(b-a));return u*u*(3-2*u)};\n'+src+'\nwindow.initRoll=albumSetup;window.opening=paintOpening;'});
  await p.evaluate(async({photos,width})=>{
    const images=await Promise.all(photos.map(async url=>{const im=new Image();im.src=url;await im.decode();return im}));
    const entry=images.pop();window.initRoll({pan:entry,entry,extras:images});
    const cv=document.createElement('canvas');cv.width=width;cv.height=width*16/9;
    const pen=cv.getContext('2d',{alpha:false});pen.imageSmoothingQuality='high';
    window.paintFrame=i=>{pen.save();pen.setTransform(width/1080,0,0,width/1080,0,0);window.opening(pen,i/30);pen.restore();return cv.toDataURL('image/jpeg',.986).split(',')[1]};
    await document.fonts.ready;
  },{photos,width});
  for(let i=0;i<129;i++){
   const bytes=Buffer.from(await p.evaluate(n=>window.paintFrame(n),i),'base64');
   fs.writeFileSync(path.join(frames,String(i).padStart(3,'0')+'.jpg'),bytes,{flag:'wx'});
  }
 }finally{await inst.close()}
 const cues=[[120,'Album'],[830,'Lift'],[1030,'Drag'],[1610,'Drop'],[1780,'Typing'],[2570,'Menu'],[2800,'Slider'],[3420,'Infinity'],[3730,'Send'],[3860,'Enter']];
 const sounds=cues.flatMap(([,k])=>['-i',path.join(assets,'foley','ui'+k+'.flac')]);
 const mix=cues.map(([ms],i)=>'['+(i+1)+':a]aresample=48000,adelay='+ms+':all=1[a'+i+'];').join('')+
  cues.map((_,i)=>'[a'+i+']').join('')+'amix=inputs='+cues.length+':normalize=0,alimiter=limit=0.82:level=0,apad,atrim=duration=4.3,afade=t=out:st=4.19:d=0.11[a]';
 const video=path.join(out,'intro.mp4');
 io(['-framerate','30','-i',path.join(frames,'%03d.jpg'),...sounds,'-filter_complex',mix,'-map','0:v','-map','[a]','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-crf','13','-preset','veryfast','-c:a','aac','-ar','48000','-ac','2','-b:a','256k','-movflags','+faststart',video]);
 return video;
}
async function main(){
 const a=process.argv.slice(2);
 const help='node scripts/render_intro.cjs --config intro.json --out 新目录\nnode scripts/render_intro.cjs --check 完整成片.mp4 --out 新验片目录';
 if(a.includes('--help')){console.log(help);return}
 insist(a.length===4&&['--config','--check'].includes(a[0])&&a[2]==='--out',help);
 const out=path.resolve(a[3]);fs.mkdirSync(out);
 const video=a[0]==='--check'?path.resolve(a[1]):await render(path.resolve(a[1]),out);
 const report=checkIntro(video,path.join(out,'proof.jpg'));
 console.log('片头抽检通过。请看 proof.jpg，并原速播放复核拖动、文字与音效。',report);
}
if(require.main===module)main().catch(err=>{console.error(err.message);process.exitCode=1});
module.exports={checkIntro};
