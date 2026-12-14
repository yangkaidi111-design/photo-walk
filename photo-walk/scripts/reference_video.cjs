#!/usr/bin/env node
'use strict';

// A private contact sheet and a measured timeline, using local files only.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const ROOT = path.resolve(__dirname, '..');
const HOME = os.homedir();
const CONFIG = path.join(HOME,'.config','photo-walk','reference.json');
const help = `用法  node scripts/reference_video.cjs --out 新建的私有目录 [--video 本次参考片 | --generic]
选择顺序为本次 --video、~/.config/photo-walk/reference.json 中的 video、随包示范 assets/reference.mp4、通用文字参考。
--generic 跳过视频和配置读取。不上传素材，不复制源视频，不覆盖既有目录。`;
const labels = {explicit:'本次指定',private:'本机私有配置',asset:'随包示范',generic:'通用文字参考'};
const generic = [
 '默认相册选主图，按住拖入 Codex，输入愿望，展开 GPT-6.3 Astra，蓝紫额度滑块拉满至 ∞，发送后接本地点建模。标注动画示意。仅明确要求无片头时直接入景。',
 '把主要运镜的起点、转向、减速和终点说清楚。能否进入或步行取决于本次素材与确认的路线。',
 '中段用一次有结果的动作或可观察的视角变化推进。没有动作依据时，留给景物和空间。',
 '光景变化共用同一构图。按住、拖动、到档、松开自然相接，天色、地面、倒影和灯光一起变化。',
 '控件退场后留一口气。选用文字片尾时分开两句，地名和署名随后出现，音乐自然收住。'
];

class InputError extends Error {}
function requireThat(ok, message){if(!ok)throw new InputError(message)}
function local(raw,base=process.cwd()){
  requireThat(typeof raw==='string' && raw.trim() && !raw.includes('\0'),'请填写本地文件或目录。');
  const s=raw.trim();
  const drive=process.platform==='win32' && /^[a-z]:[\\/]/i.test(s);
  requireThat(!/^[\\/]{2}/.test(s) && (drive || !/^[a-z][a-z\d+.\-]*:/i.test(s)),'只接受本地路径，不接受网址、网络共享或协议地址。');
  return /^[~][\\/]/.test(s) ? path.resolve(HOME,s.slice(2)) : path.resolve(base,s);
}
function parse(args){
  const p={};
  for(let i=0;i<args.length;i++){
    const flag=args[i];
    if(flag==='--generic'){p.generic=true;continue}
    requireThat(['--video','--out'].includes(flag) && args[i+1] && !args[i+1].startsWith('--'),help);
    const key=flag.slice(2);
    requireThat(!(key in p),'请勿重复指定参数。');
    p[key]=local(args[++i]);
  }
  requireThat(p.out && !(p.generic && p.video),help);
  return p;
}
function choose(p){
  if(p.generic)return {source:'generic'};
  if(p.video)return {source:'explicit',file:p.video};
  if(fs.existsSync(CONFIG)){
    let data;
    try{
      const s=fs.statSync(CONFIG);
      if(!s.isFile()||s.size>65536)throw Error();
      data=JSON.parse(fs.readFileSync(CONFIG,'utf8').replace(/^\uFEFF/,''));
    }catch{throw new InputError('私有配置无法读取，请检查 UTF-8 JSON 格式，或指定 --video / --generic。')}
    const file=local(data?.video,path.dirname(CONFIG));
    if(fs.existsSync(file))return {source:'private',file};
    console.warn('私有配置中的参考片不存在，继续检查随包示范。');
  }
  const asset=path.join(ROOT,'assets','reference.mp4');
  return fs.existsSync(asset)?{source:'asset',file:asset}:{source:'generic'};
}
function run(tool,args,input,cap=2*1024*1024){
  const exe=process.env[tool.toUpperCase()+'_PATH']||tool;
  const r=spawnSync(exe,['-v','error',...args],{input,encoding:null,windowsHide:true,maxBuffer:cap,timeout:600000});
  requireThat(!r.error&&r.status===0,tool+' 运行失败。请检查本机程序、解码支持和文件完整性，长片可先在本机截取需要的片段。');
  return r.stdout;
}
function round(x){return Math.round(x*1000)/1000}
function rate(s){
  const [n,d]=String(s).split('/').map(Number);
  return d>0&&n>0?round(n/d):null;
}
function probe(file){
  let ok=false;
  try{
    const s=fs.statSync(file); fs.accessSync(file,fs.constants.R_OK);
    ok=s.isFile()&&s.size>0;
  }catch{}
  requireThat(ok,'本地参考片不存在、不可读或为空，请检查文件。');
  const ext=path.extname(file).toLowerCase();
  const types={'.mov':'mov','.mp4':'mov','.m4v':'mov','.webm':'matroska','.mkv':'matroska','.avi':'avi','.ts':'mpegts','.mts':'mpegts','.m2ts':'mpegts','.mpg':'mpeg','.mpeg':'mpeg'};
  requireThat(types[ext],'请选择 MP4、MOV、M4V、WebM、MKV、AVI、TS 或 MPEG 本地视频。');
  // No playlists, URL fetching, shell invocation or unrestricted demuxing.
  const input=['-protocol_whitelist','file','-f',types[ext],'-i',file];
  // Read streams for both modern rotation matrices and legacy rotation tags.
  const info=JSON.parse(run('ffprobe',['-of','json','-show_streams','-show_format',...input]).toString('utf8'));
  const v=info.streams?.find(s=>s.codec_type==='video'&&!s.disposition?.attached_pic);
  const a=info.streams?.find(s=>s.codec_type==='audio');
  const duration=Number(v?.duration)||Number(info.format?.duration);
  requireThat(v?.width>0&&v?.height>0&&Number.isFinite(duration)&&duration>0,'没有找到可读的画面和片长。');
  const rotation=Number(v.side_data_list?.find(d=>d.rotation!=null)?.rotation??v.tags?.rotate)||0;
  const sar=rate(v.sample_aspect_ratio?.replace(':','/'))||1;
  let ratio=v.width*sar/v.height;
  if(Math.abs(rotation)%180===90)ratio=1/ratio;
  const video={seconds:round(duration),width:v.width,height:v.height,rotation,displayAspect:round(ratio),codec:v.codec_name,
    fps:rate(v.avg_frame_rate)||rate(v.r_frame_rate),frames:Number(v.nb_frames)||null};
  const audio=a?{codec:a.codec_name,channels:a.channels,sampleRate:Number(a.sample_rate)}:null;
  return {v,a,input,video,audio,duration,ratio};
}
function analyze(meta){
  const {v,a,input,ratio,duration}=meta;
  const w=ratio>=1?320:Math.max(16,2*Math.round(178*ratio));
  const h=ratio>=1?Math.max(16,2*Math.round(160/ratio)):356;
  const count=Math.min(240,Math.max(1,Math.ceil(duration*4)));
  const step=duration/count,stride=w*h*3;
  const filter='setpts=PTS-STARTPTS,fps=fps='+count+'/'+duration.toFixed(6)+':round=near:eof_action=pass,scale='+w+':'+h+':flags=area,setsar=1';
  const frameBytes=run('ffmpeg',['-nostdin',...input,'-map','0:'+v.index,'-an','-sn','-dn','-vf',filter,'-frames:v',String(count),
    '-f','rawvideo','-pix_fmt','rgb24','pipe:1'],null,(count+1)*stride+65536);
  requireThat(frameBytes.length>=stride&&frameBytes.length%stride===0,'没有解码到完整的参考画面。');
  const n=frameBytes.length/stride;
  const hz=8000;
  let pcm;
  if(a){
    try{
      pcm=run('ffmpeg',['-nostdin',...input,'-map','0:'+a.index,'-vn','-sn','-dn','-t',String(duration),
        '-ac','1','-ar',String(hz),'-f','s16le','pipe:1'],null,Math.min(64*1024*1024,Math.ceil(duration*hz*2)+65536));
    }catch{console.warn('未能分析声音，将只提供画面节奏。')}
  }
  const lag=Number(a?.start_time||0)-Number(v.start_time||0);
  const frames=[],samples=[];
  for(let i=0;i<n;i++){
    const pixels=frameBytes.subarray(i*stride,(i+1)*stride);
    let luma=0,diff=0;
    for(let j=0;j<stride;j+=3){
      luma+=.213*pixels[j]+.715*pixels[j+1]+.072*pixels[j+2];
      if(i)for(let c=0;c<3;c++)diff+=Math.abs(pixels[j+c]-frames[i-1][j+c]);
    }
    let audioDb=null;
    if(pcm){
      const start=Math.max(0,Math.round((step*i-lag)*hz)),end=Math.min(pcm.length/2,Math.round((step*(i+1)-lag)*hz));
      let sum=0;
      for(let j=start;j<end;j++)sum+=(pcm.readInt16LE(j*2)/32768)**2;
      if(end>start)audioDb=round(10*Math.log10(sum/(end-start)+1e-12));
    }
    samples.push({t:round((i+.5)*step),luma:round(luma/(w*h)),change:i?round(diff/stride):null,audioDb});
    frames.push(pixels);
  }
  return {frames,samples,w,h,step};
}

// A tiny timestamp raster avoids any dependency on system fonts or drawtext.
const digits=['75557','26227','71747','71717','55711','74717','74757','71111','75757','75717'];
function renderSheet(data,ids){
  const {frames,samples,w,h}=data;
  const cols=w<h?5:4,cell=Math.max(144,w),xStep=cell+4,yStep=h+28,width=cols*xStep,height=Math.ceil(ids.length/cols)*yStep;
  const rgb=Buffer.alloc(width*height*3,18);
  ids.forEach((id,k)=>{
    const left=(k%cols)*xStep+2,x0=left+Math.floor((cell-w)/2),y0=Math.floor(k/cols)*yStep+2;
    for(let y=0;y<h;y++)frames[id].copy(rgb,((y0+y)*width+x0)*3,y*w*3,(y+1)*w*3);
    const time=samples[id].t.toFixed(2);
    let x=left+4;
    for(const digit of time){
      const glyph=digits[digit]||'00002';
      for(let y=0;y<5;y++)for(let j=0;j<3;j++)if(Number(glyph[y])&(4>>j)){
        for(let dy=0;dy<3;dy++){
          const i=((y0+h+5+y*3+dy)*width+x+j*3)*3;
          if(x+j*3+3<left+cell)rgb.fill(236,i,i+9);
        }
      }
      x+=12;
    }
  });
  return run('ffmpeg',['-nostdin','-f','rawvideo','-pix_fmt','rgb24','-s',width+'x'+height,'-i','pipe:0',
    '-map_metadata','-1','-frames:v','1','-c:v','mjpeg','-q:v','2','-f','image2pipe','pipe:1'],rgb,8*1024*1024);
}
function summarize(meta,data){
  const {samples,step}=data,n=samples.length;
  const keep=new Set([0,n-1]);
  // More detail at the opening and the close. A high-change pair can
  // indicate a cut, a light change or fast camera movement.
  for(const [lo,hi,count] of [[0,.12,10],[.12,.88,38],[.88,1,10]]){
    for(let j=0;j<count;j++)keep.add(Math.min(n-1,Math.floor(n*(lo+(hi-lo)*(j+.5)/count))));
  }
  const changes=[];
  for(const row of samples.slice(1).sort((a,b)=>b.change-a.change)){
    if(row.change<1||changes.length>=8)break;
    if(changes.every(r=>Math.abs(row.t-r.t)>Math.max(step,meta.duration*.039)))changes.push(row);
  }
  const ids=[...keep].sort((a,b)=>a-b);
  const sheets=[];
  while(ids.length){
    const select=ids.splice(0,20);
    const file='sheet-'+String(sheets.length+1).padStart(2,'0')+'.jpg';
    sheets.push({file,at:select.map(i=>samples[i].t),jpeg:renderSheet(data,select)});
  }
  return {sheets,changes:changes.sort((a,b)=>a.t-b.t)};
}
function writePrivate(out,files){
  // Do not leave an analysis or a contact sheet inside the shareable skill.
  let existing=out;
  while(!fs.existsSync(existing)&&path.dirname(existing)!==existing)existing=path.dirname(existing);
  const rel=path.relative(fs.realpathSync(ROOT),fs.realpathSync(existing));
  const inside=rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel));
  requireThat(!inside,'请将私有分析目录放在 Skill 之外。');
  requireThat(!fs.existsSync(out),'分析目录已存在，请换一个新目录。');
  fs.mkdirSync(path.dirname(out),{recursive:true,mode:0o700});
  fs.mkdirSync(out,{mode:0o700});
  for(const [name,bytes] of files)fs.writeFileSync(path.join(out,name),bytes,{mode:0o600,flag:'wx'});
}
function main(){
  const args=process.argv.slice(2);
  if(args.includes('--help')||args.includes('-h'))return console.log(help);
  const opts=parse(args),{source,file}=choose(opts);
  const report={source},files=[];
  const lines=['# 私有参考分析','', '来源为'+labels[source]+'。请勿将此目录发布或放进分享包。',''];
  if(file){
    const meta=probe(file),data=analyze(meta);
    const {sheets,changes}=summarize(meta,data);
    Object.assign(report,{video:meta.video,audio:meta.audio,step:round(data.step),samples:data.samples,changes,
      sheets:sheets.map(({file,at})=>({file,at}))});
    const v=meta.video;
    lines.push(v.seconds+' 秒，编码尺寸 '+v.width+' × '+v.height+'，旋转 '+v.rotation+'°，平均帧率 '+(v.fps??'未知')+'。','',
      '按顺序查看以下联系表。数字为近似秒数，取样间隔约 '+report.step+' 秒。','');
    for(const {file,jpeg} of sheets){files.push([file,jpeg]);lines.push('!['+file+']('+file+')','')}
    lines.push('## 优先复核的变化区间','','请回看下表所列时刻的前后画面。运动、闪光、遮挡、转场都可能造成变化，不能直接认定为切镜。','',
      '| 近似秒数 | 相邻画面 RGB 平均绝对差 | 亮度 | 单声道 RMS dBFS |','| --- | --- | --- | --- |');
    for(const row of changes)lines.push('| '+[row.t,row.change,row.luma,row.audioDb??'无数据'].join(' | ')+' |');
    lines.push('','请按照片入场、主要运镜、交互变化、片尾停留分段。为本次拍摄写出可借用的节奏和应舍弃的动作，选镜后再制作。');
  }else{
    report.guidance=generic;
    lines.push('没有读取参考视频。按本次照片和选择确定路线。','',...generic.map((s,i)=>(i+1)+'. '+s));
  }
  files.push(['report.json',JSON.stringify(report,null,2)+'\n'],['timeline.md',lines.join('\n')+'\n']);
  writePrivate(opts.out,files);
  console.log(labels[source]+(file?'。抽样 '+report.samples.length+' 帧，输出 '+report.sheets.length+' 张联系表。':'。')+'已写入 timeline.md 和 report.json。');
}
try{main()}catch(e){console.error(e instanceof InputError?e.message:'本地分析失败，请检查文件、输出目录权限和剩余空间。');process.exitCode=1}
