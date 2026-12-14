#!/usr/bin/env node
'use strict';
// Render the entire scene, then mix audio using the timestamps captured in that render.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {execFileSync:run}=require('node:child_process'),{createRequire}=require('node:module');
const readPhoto=require('../assets/winter/read-photo.cjs');
const {validatePlan,checkShots}=require('./check_shots.cjs');
const root=path.resolve(__dirname,'..'),ffmpeg=process.env.FFMPEG_PATH||'ffmpeg',probe=process.env.FFPROBE_PATH||'ffprobe';
const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
const help=`完整展示片 · 9:16 · 30 fps
  node scripts/make_film.cjs winter.json out.mp4 [--width 2160] [--work project]
  node scripts/make_film.cjs scene.html out.mp4 --materials materials.json --audio final-mix.wav [--width 1080] [--supersample 2]
  node scripts/make_film.cjs winter.json draft.mp4 --proof --work proof
输入 JSON 使用雪谷模板。HTML 应是已审查、自包含、提供完整时间线的场景。不要输入普通翻页相册。
定制场景默认查找 HTML 同目录下的 materials.json。由制作助手填写，含 place、entry、extras，视频可选。
已有可信自包含 HTML 缺少原素材时可加 --reuse-html 复用原场景，不能用于新片。
新分镜设置 albumRoute 和 albumPlan，支持 aerial、indoor、ground、mixed。正式导出使用 --audio 提供场景混音，预演可省略。
默认 1080 × 1920，4K 指定 2160。--proof 仅抽帧验片，不生成 MP4。
--supersample 1、1.5 或 2，默认 1。按倍率渲染后缩回成片尺寸。内部宽度上限为雪谷 2160、定制场景 3240。
--work 使用新的工作目录，保存帧、事件、混音与校验记录。不要把工作目录打包进分享的 Skill。
可用 NODE_PATH、CHROME_PATH、PYTHON、FFMPEG_PATH、FFPROBE_PATH 指向本机工具。`;
function verify(x,msg){if(!x)throw Error(msg)}
function parse(){
 const a=process.argv.slice(2);verify(a.length>=2,help);
 const input=path.resolve(a.shift()),out=path.resolve(a.shift());
 let width=1080,supersample=1,dir,proof=false,reuse=false,audio,materials;
 while(a.length){
  const k=a.shift();if(k==='--reuse-html'){reuse=true;continue}if(k==='--proof'){proof=true;continue}
  const val=a.shift();verify(val&&!val.startsWith('--'),'缺少参数 '+k);
  if(k==='--width')width=Number(val);
  else if(k==='--supersample')supersample=Number(val);
  else if(k==='--materials')materials=path.resolve(val);
  else if(k==='--audio')audio=path.resolve(val);
  else if(k==='--work')dir=path.resolve(val);
  else throw Error('未知参数 '+k);
 }
 verify(fs.statSync(input).isFile()&&/\.(?:json|html?)$/i.test(input),'需要场景 JSON 或 HTML');
 verify(/\.mp4$/i.test(out)&&!fs.lstatSync(out,{throwIfNoEntry:false}),'输出必须是新的 MP4 文件');
 verify([540,720,1080,1440,2160].includes(width),'可用宽度为 540、720、1080、1440、2160');
 verify([1,1.5,2].includes(supersample),'--supersample 只接受 1、1.5 或 2。');
 const height=width*16/9,renderWidth=width*supersample,renderHeight=height*supersample;
 const winter=/\.json$/i.test(input),limit=winter?2160:3240;
 verify(Number.isInteger(renderWidth)&&Number.isInteger(renderHeight),'渲染宽高必须是整数。');
 verify(renderWidth<=limit,(winter?'雪谷模板':'定制场景')+'内部渲染宽度上限为 '+limit+'，当前为 '+renderWidth+'。请降低 --supersample 或 --width。');
 if(audio)verify(fs.statSync(audio).isFile()&&/\.(?:wav|mp3|aac|m4a|flac)$/i.test(audio),'请提供完整的本地混音');
 if(dir)verify(!fs.lstatSync(dir,{throwIfNoEntry:false}),'工作目录应为新目录，以免混入旧帧');
 verify(!reuse||(!winter&&!materials),'--reuse-html 仅用于缺少原始素材清单的既有独立 HTML。');
 return {input,out,reuse,width,height,supersample,renderWidth,renderHeight,dir,proof,audio,materials,winter}
}
const {browser}=require('./local_browser.cjs');
const command=(cmd,args)=>run(cmd,args,{stdio:'inherit',windowsHide:true});
function inspect(file){
 return JSON.parse(run(probe,['-v','error','-of','json','-show_streams','-show_format',file],{encoding:'utf8'}))
}
function publish(file,out){
 fs.copyFileSync(file,out,fs.constants.COPYFILE_EXCL)
}
async function capture(api,p,html,dir,winter){
 const url=pathToFileURL(html);url.searchParams.set('render','1');url.searchParams.set('w',String(p.renderWidth));
 const options=['--disable-background-networking','--disable-extensions','--disable-renderer-backgrounding','--enable-webgl'];
 if(process.env.SOFTWARE_GL==='1')options.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
 else if(process.platform==='darwin')options.push('--use-angle=metal','--enable-gpu','--enable-gpu-rasterization','--ignore-gpu-blocklist');
 const instance=await api.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:options});
 try{
  const page=await instance.newPage({offline:true,serviceWorkers:'block',acceptDownloads:false,viewport:{width:540,height:960},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',d=>d.dismiss().catch(()=>{}));
  await page.route('**/*',route=>{const u=route.request().url();return u===url.href||/^(data|blob):/.test(u)?route.continue():route.abort()});
  // Observe the model text actually drawn by the local animation. Do not record any other text.
  await page.addInitScript(({renderWidth,renderHeight,supersample})=>{
   const proto=CanvasRenderingContext2D.prototype,draw=proto.fillText;
   window.__walkLabelHits=0;
   proto.fillText=function(value,...args){
    if(this.globalAlpha>.55&&String(value).includes('GPT-6.3 Astra'))window.__walkLabelHits++;
    return draw.call(this,value,...args);
   }
   // Some scenes draw WebGL into a detached canvas and upscale it into
   // the JPEG canvas. Check the observed backing buffers as well as JPEGs.
   if(supersample>1){
    const contexts=new Set();
    for(const Canvas of [globalThis.HTMLCanvasElement,globalThis.OffscreenCanvas]){
     if(!Canvas)continue;
     const original=Canvas.prototype.getContext;
     Canvas.prototype.getContext=function(kind,...args){
      const ctx=original.call(this,kind,...args);
      if(ctx&&/^(?:experimental-)?webgl2?$/.test(kind))contexts.add(ctx);
      return ctx;
     };
    }
    window.__walkBuffers=()=>{
     if(!contexts.size)return null;
     for(const gl of contexts){
      if(gl.drawingBufferWidth>=renderWidth&&gl.drawingBufferHeight>=renderHeight)return true;
     }
     return false;
    };
   }
  },{renderWidth:p.renderWidth,renderHeight:p.renderHeight,supersample:p.supersample});
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>!!(window.albumReady||window.albumError),null,{timeout:90000});
  const info=await page.evaluate(()=>({length:window.albumDuration,error:window.albumError,api:typeof window.albumFrame,flat:!!document.querySelector('canvas#page + nav#bar')}));
  verify(!info.error&&!errors.length,info.error||errors.join(' '));
  verify(!info.flat&&info.api==='function'&&Number.isFinite(info.length)&&info.length>0,'请提供完整三维展示时间线，普通翻页相册不能作为完整成片。');
  const fps=30,frames=Math.round(info.length*fps);
  if(!p.proof&&p.audio){const a=inspect(p.audio).streams.find(s=>s.codec_type==='audio');verify(a&&Number(a.duration)>=frames/fps-.04,'外部音轨缺失或短于成片，请先准备全长混音。')}
 if(winter)verify(frames===1500,'雪谷长片应为 1500 帧');
  const picks=new Set([0,21,39,65,79,91,96,112,114,122,132,146,163,168,178,190,204,230,244,254,267,285,301,317,336,358,371,388,407,422,438,448,450,457,497,572,620,720,796,895,996,1066,1147,1233,1303,1370,1400,1440,1473,1499,frames-1]);
  const {mode,plan,hasCamera}=await page.evaluate(winter=>({
    mode:winter?'winter':(window.albumRoute||'outdoor'),
    plan:winter?undefined:window.albumPlan,hasCamera:typeof window.albumCamera==='function'
  }),winter);
  const planned=plan!==undefined;
  const shots=planned?validatePlan(plan,info.length,mode):[];
  if(planned){
   verify(p.proof||p.audio,'新分镜正式导出请提供 --audio 全长混音。预演可使用 --proof，不会调用雪地混音。');
   verify(hasCamera||!shots.some(s=>s.camera),'连续分镜、飞行或步行需要 window.albumCamera() 读取实际相机。');
   fs.writeFileSync(path.join(dir,'plan.json'),JSON.stringify(plan,null,2));
   for(const {first,stop,recordStart} of shots){
    const end=stop-1;
    for(const u of [0,.25,.5,.75,1])picks.add(Math.round(first+(end-first)*u));
    for(const j of [recordStart,first])for(let offset=-3;offset<=2;offset++)picks.add(j+offset);
    if(recordStart<first)picks.add(Math.floor((recordStart+first)/2));
   }
   if(plan.intro)for(let i=0;i<shots[0].first;i+=10)picks.add(i);
  }else{
   verify(['winter','indoor','outdoor','custom'].includes(mode)&&(winter||mode!=='winter'),'新路线请提供与 albumRoute 匹配的 albumPlan。');
  }
  const standard=!planned&&mode!=='custom'&&frames===1500;
  const flight=standard&&(mode==='outdoor'||winter),samples=[],labels=[];
  if(flight)verify(await page.evaluate(()=>typeof window.albumCamera==='function'),'户外标准片请提供 window.albumCamera() 读取渲染相机，见 references/full-film.md。');
  const begin=Date.now();let next=0,checkedFrames=0,webglBuffer=null,shotIndex=0;
  function checkBuffer(){
   verify(webglBuffer!==false,'检测到的 WebGL 绘图缓冲区均小于 '+p.renderWidth+' × '+p.renderHeight+'。请按 w 初始化三维渲染尺寸，检查设备上限，不能只放大合成画布。');
  }
  for(let i=0;i<frames;i++){
   while(shotIndex<shots.length&&i>=shots[shotIndex].stop)shotIndex++;
   const shot=shots[shotIndex];
   const record=planned?!!(shot&&i>=shot.recordStart&&shot.camera):flight&&i>=168&&i<=450;
   // Events may be emitted by a brief interaction between saved proof frames.
   if(!planned&&p.proof&&!picks.has(i)&&!record)continue;
   const intro=standard&&i>=52&&i<124;
   const {s,view,label,buffer}=await page.evaluate(async ({t,record,intro,save,check})=>{
     if(intro)window.__walkLabelHits=0;
     const result=await window.albumFrame(t);
     return {s:save?result:null,view:record?window.albumCamera():null,label:intro?window.__walkLabelHits:0,
             buffer:check?window.__walkBuffers():null};
   },{t:i/fps,record,intro,save:!p.proof||picks.has(i),check:p.supersample>1&&webglBuffer!==true});
   if(buffer!==null)webglBuffer=buffer;
   verify(!errors.length,errors.join(' '));
   if(record)samples.push({...view,t:i/fps});
   if(label)labels.push([i,label]);
   if(i===122&&standard)verify(labels.some(([j])=>j<82)&&labels.some(([j,hits])=>j>=88&&j<=115&&hits>=2),'片头输入和展开设置阶段都应绘制 GPT-6.3 Astra，请检查相册动画。');
   if(flight&&record&&i===450){
    fs.writeFileSync(path.join(dir,'camera.json'),JSON.stringify(samples));
    const report=require('./check_flight.cjs').checkFlight(samples);
    fs.writeFileSync(path.join(dir,'flight-check.json'),JSON.stringify(report,null,2));
    verify(report.ok,report.errors.join('。'));
    checkBuffer();
   }
   if(p.proof&&!picks.has(i))continue;
   verify(typeof s==='string','场景没有返回 JPEG 数据');
   const bytes=Buffer.from(s.replace(/^data:image\/jpeg;base64,/,''),'base64');
   verify(bytes.length>500&&bytes.readUInt16BE(0)===65496&&bytes.readUInt16BE(bytes.length-2)===65497,'帧损坏 '+i);
   const {w,h}=readPhoto(bytes,'第 '+i+' 帧');
   verify(w===p.renderWidth&&h===p.renderHeight,'第 '+i+' 帧是 '+w+' × '+h+'，应为 '+p.renderWidth+' × '+p.renderHeight+'。请让场景按 w 原尺寸渲染，禁止事后放大。');
   checkedFrames++;
   fs.writeFileSync(path.join(dir,'frames',String(i).padStart(5,'0')+'.jpg'),bytes,{flag:'wx'});
   if(i===frames-1||Date.now()>=next){console.log('已渲染',i+1,'/',frames,'耗时',Math.round((Date.now()-begin)/1000),'秒');next=Date.now()+15000}
  }
  checkBuffer();
  if(p.supersample>1&&webglBuffer===null)console.warn('未观察到主线程 WebGL 缓冲区，仅核实了 JPEG 尺寸。请另行核对三维绘制及离屏渲染尺寸。');
  const sampling={supersample:p.supersample,renderWidth:p.renderWidth,renderHeight:p.renderHeight,width:p.width,height:p.height,checkedFrames,webglBuffer};
  fs.writeFileSync(path.join(dir,'sampling.json'),JSON.stringify(sampling,null,2));
  const events=await page.evaluate(()=>window.albumEvents||[]);verify(Array.isArray(events),'缺少事件表');
  const eventsFile=path.join(dir,'events.json');fs.writeFileSync(eventsFile,JSON.stringify(events,null,1));
  if(planned){
   fs.writeFileSync(path.join(dir,'camera.json'),JSON.stringify(samples));
   const report=checkShots(plan,samples,events,info.length);
   fs.writeFileSync(path.join(dir,'shots-check.json'),JSON.stringify({...report,duration:info.length},null,2));
   for(const warning of report.warnings)console.warn(warning);
   verify(report.ok,report.errors.join(' '));
   console.log('已按',mode,'校验',shots.length,'个分镜。请人工复核构图、交互结果、片头选择和混音。');
  }
  if(winter){
   const has=(type,x,y)=>events.some(v=>v.type===type&&v.t>=x&&v.t<y);
   verify(has('uiDrag',0,2)&&has('uiTyping',1,3)&&has('uiSend',3,4.5),'开场拖图、输入、发送事件不完整');
   verify(has('fly',4.7,4.91)&&has('step',14.8,24)&&has('mode',30,45),'飞行、行走或光景事件缺失');
   const ending=JSON.parse(fs.readFileSync(p.input,'utf8').replace(/^\uFEFF/,'')).ending||'signature';
   if(ending==='album')verify(has('shutter',45,48)&&has('uiAlbum',48.6,49.3),'缺少相册快门或返回相册事件');
   else verify(!has('shutter',44,50)&&!has('uiAlbum',44,50),'英文或纯景片尾不应混入相册声效');
   verify(events.some(v=>v.type==='step'&&v.backward),'缺少后退脚步');
  }
  return {frames,seconds:frames/fps,eventsFile,sampling,introMode:planned&&plan.introPending?'pending':planned&&plan.introOptOut?'omit':'full'}
 }finally{await instance.close()}
}
async function main(){
 if(process.argv.includes('--help')){console.log(help);return}
 const p=parse(),winter=p.winter;
 const manifest=winter?p.input:(p.materials||path.join(path.dirname(p.input),'materials.json'));
 if(p.reuse){console.log('按已有 HTML 续做，未校验原始照片数量、地点及机位。');}else{
 const counts=require('./check_inputs.cjs').checkInputs(manifest);
 console.log('已检查',counts.photoCount,'张照片和',counts.videoCount,'段视频。请人工核对视角与拍摄地点。');
 }
 const api=browser();
 if(!p.proof&&!winter)verify(p.audio,'自定义场景正式导出需要 --audio 全长混音。仅看分镜请用 --proof。');
 if(!p.proof){run(ffmpeg,['-version']);run(probe,['-version']);if(winter&&!p.audio)run(python,['-B','-c','import numpy,scipy,soundfile'])}
 fs.mkdirSync(path.dirname(p.out),{recursive:true});
 const d=p.dir||fs.mkdtempSync(path.join(path.dirname(p.out),'.photo-walk-'));
 fs.mkdirSync(path.join(d,'frames'),{recursive:true});
 console.log('工作目录',d);
 console.log('内部渲染',p.renderWidth,'×',p.renderHeight,'，超采样',p.supersample,'倍，目标成片',p.width,'×',p.height);
 const html=winter?path.join(d,'scene.html'):p.input;
 if(winter)command(process.execPath,[path.join(root,'assets','winter','make.cjs'),p.input,html]);
 const {frames,seconds,eventsFile,sampling,introMode}=await capture(api,p,html,d,winter);
 if(p.proof){console.log('仅完成内部渲染尺寸抽帧，请检查工作目录中 frames、sampling.json 与 events.json。');return}
 const wav=p.audio||path.join(d,'mix.wav');
 if(!p.audio)command(python,['-B',path.join(__dirname,'mix_film.py'),eventsFile,wav,String(seconds)]);
 const stream=inspect(wav).streams.find(s=>s.codec_type==='audio');
 verify(stream&&Number(stream.duration)>=seconds-.04,'所给音轨短于成片，请准备全长混音');
 const staging=path.join(d,'master.mp4');
 const high=p.width===2160,mac=high&&process.platform==='darwin'&&process.env.SOFTWARE_HEVC!=='1';
 function encode(hw){
  const codec=high?['-c:v',hw?'hevc_videotoolbox':'libx265','-tag:v','hvc1','-profile:v','main10',...(hw?['-b:v','61M']:['-preset','fast','-crf','17'])]:['-c:v','libx264','-crf','15','-preset','fast'];
  const scale='scale='+p.width+':'+p.height+':flags=lanczos+accurate_rnd:in_range=full:';
  const vf=scale+(hw?'out_range=full,format=yuv420p,colorspace=iall=bt601-6-625:all=bt709:irange=pc:range=tv:fast=1:format=yuv420p10,format=p010le':'out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format='+(high?'yuv420p10le':'yuv420p'));
  command(ffmpeg,['-nostdin','-loglevel','error','-y','-framerate','30','-start_number','0','-i',path.join(d,'frames','%05d.jpg'),'-i',wav,'-map','0:v:0','-map','1:a:0','-t',String(seconds),'-vf',vf,...codec,'-g','60','-pix_fmt',hw?'p010le':high?'yuv420p10le':'yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','288k','-ar','48000','-ac','2','-movflags','+faststart','-map_metadata','-1',staging])
 }
 console.log('正在编码');try{encode(mac)}catch(err){if(!mac)throw err;console.log('改用软件 HEVC 编码');encode(false)}
 const {streams}=inspect(staging),v=streams.find(s=>s.codec_type==='video'),a=streams.find(s=>s.codec_type==='audio');
 verify(v&&a&&v.width===p.width&&v.height===p.height&&+v.nb_frames===frames&&v.r_frame_rate==='30/1'&&Math.abs(+v.duration-seconds)<.04&&Math.abs(+a.duration-seconds)<.04&&a.channels===2,'帧数、尺寸或声音时长检查失败');
 const opening=introMode==='full'?require('./render_intro.cjs').checkIntro(staging,path.join(d,'intro-proof.jpg')):null;
 if(opening&&!p.dir)publish(path.join(d,'intro-proof.jpg'),p.out+'.intro.jpg');
 const report={introMode,opening,seconds,frames,...sampling,fps:30,video:v.codec_name,audio:a.codec_name,channels:a.channels};
 fs.writeFileSync(path.join(d,'report.json'),JSON.stringify(report,null,2));publish(staging,p.out);
 console.log(introMode==='pending'?'仅为中间正片。请拼接片头并用 render_intro.cjs --check 复查最终视频。':'完整成片已写入',p.out,report);
 if(!p.dir)fs.rmSync(d,{recursive:true,force:true});
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
