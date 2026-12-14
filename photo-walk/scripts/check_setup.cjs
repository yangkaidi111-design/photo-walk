#!/usr/bin/env node
'use strict';
// Read-only companion to make_film.cjs. No album paths or downloads.
const fs = require('fs');
const {executable,findBrowser}=require('./local_browser.cjs');
const {spawnSync} = require('child_process');
const env = {...process.env, PYTHONDONTWRITEBYTECODE:'1', NODE_DISABLE_COMPILE_CACHE:'1'};
delete env.FFREPORT; // FFmpeg can otherwise create a report just from a version check.
delete env.PYTHONINSPECT;
delete env.NODE_COMPILE_CACHE;

// Never echo executable names supplied by the user, command output or stack traces.
function query(command, args) {
  try {
    const result = spawnSync(command, args, {
      env, shell:false, windowsHide:true, timeout:30000, encoding:'utf8',
      stdio:['ignore','pipe','pipe'], maxBuffer:4*1024*1024
    });
    return result.status===0 && !result.error ? result.stdout : '';
  } catch { return ''; }
}
function jsonQuery(command, args) {
  try {
    const obj=JSON.parse(query(command,args));
    if (obj && typeof obj==='object') return obj;
  } catch {}
  return {};
}
async function browserProbe(smoke) {
  const {name,api,file}=findBrowser();
  let usable=false;
  try {usable=executable(file)}catch{}
  const result={name,usable};
  if(!smoke||!api)return result;
  const args=['--disable-background-networking','--disable-extensions','--disable-renderer-backgrounding','--enable-webgl'];
  if(process.env.SOFTWARE_GL==='1')args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
  else if(process.platform==='darwin')args.push('--use-angle=metal','--enable-gpu','--enable-gpu-rasterization','--ignore-gpu-blocklist');
  let browser;
  try{
    browser=await api.launch({headless:true,timeout:14000,executablePath:file||undefined,args});
    result.started=true;
    const page=await browser.newPage({offline:true,serviceWorkers:'block',acceptDownloads:false});
    result.gl=await page.evaluate(()=>{
      const el=document.createElement('canvas');el.width=el.height=16;
      const gl=el.getContext('webgl2'); if(!gl)return false;
      gl.clearColor(.25,.50,.75,1);gl.clear(gl.COLOR_BUFFER_BIT);
      const p=new Uint8Array(4);gl.readPixels(7,7,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
      return p[0]>=62&&p[0]<=66&&p[1]>=126&&p[1]<=130&&p[2]>=189&&p[2]<=193;
    });
  }catch{result.started=!!browser}finally{if(browser)await browser.close().catch(()=>{})}
  return result;
}
function trialEncode(command,probe) {
  // Send only generated test frames and silence through pipes. No output files.
  const opts={env,shell:false,windowsHide:true,timeout:20000,maxBuffer:4194304};
  const result=spawnSync(command,['-nostdin','-v','error','-f','lavfi','-i','color=size=180x320:rate=30:color=navy','-f','lavfi','-i','anullsrc=r=48000:cl=stereo','-t','0.3','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'],opts);
  if(result.status!==0||!result.stdout?.length)return false;
  const read=spawnSync(probe,['-v','error','-of','json','-show_streams','pipe:0'],{...opts,input:result.stdout,encoding:'utf8'});
  try{
    const streams=JSON.parse(read.stdout).streams;
    return streams.some(s=>s.codec_name==='h264'&&s.width===180)&&streams.some(s=>s.codec_name==='aac'&&s.channels===2);
  }catch{return false}
}

const pythonProbe=String.raw`
import sys, json
info = {'py3': sys.version_info >= (3, 10)}
try:
    from numpy.random import default_rng
    info['numpy'] = True
except Exception:
    pass
try:
    from scipy import ndimage, signal
    info['scipy'] = True
except Exception:
    pass
try:
    import soundfile as sf
    info['soundfile'] = all(sf.check_format(fmt, 'PCM_24') for fmt in ('FLAC', 'WAV'))
except Exception:
    pass
print(json.dumps(info))
`;

function main() {
 const flags=process.argv.slice(2);
 if(flags.includes('--help')||flags.includes('-h')||flags.some(k=>!['--web','--audio','--test'].includes(k))||flags.includes('--web')&&flags.includes('--audio')){
   console.log('用法  node scripts/check_setup.cjs [--web 或 --audio] [--test]\n默认检查模板自动混音。--web 检查网页制作和抽帧。--audio 使用已有混音。--test 离线测试浏览器及所需编码。');
   if(!flags.includes('--help')&&!flags.includes('-h'))process.exitCode=2;
   return;
 }
 const web=flags.includes('--web'),mix=!web&&!flags.includes('--audio'),test=flags.includes('--test');
 const windows=process.platform==='win32',mac=process.platform==='darwin',apt=fs.existsSync('/etc/debian_version');
 let missing=0;
 function check(ok,name,fix){
   if(!ok)missing++;
   console.log(ok?'[通过] '+name:'[待处理] '+name+'。'+fix);
 }
 console.log((windows?'Windows':mac?'macOS':process.platform)+' · '+(web?'互动网页制作 / 抽帧':mix?'成片与自动混音':'成片与自备音轨')+' · 不读取照片，不下载软件');
 check(Number(process.versions.node.split('.')[0])>=18,'Node.js 18+','请从 https://nodejs.org/ 安装受支持的 LTS 版并重开终端。');
 const result=jsonQuery(process.execPath,[__filename,test?'--browser-test':'--browser-probe']);
 const pkg=['playwright','playwright-core'].includes(result.name)?result.name:'';
 check(pkg,pkg||'Playwright','在独立制作目录执行 npm install --save-dev playwright，再执行 npx playwright install chromium。');
 if(pkg){
   check(test?result.started:result.usable,test?'离线 Chromium 启动':'本地 Chromium 程序',
     process.env.CHROME_PATH?'检查 CHROME_PATH 是否指向实际可执行文件，并检查本机启动权限。':
      '在同一目录执行 npx playwright install chromium，或指定已有 Chrome 的 CHROME_PATH。Linux 缺系统库请参阅 references/setup.md。');
   if(test&&result.started)check(result.gl,'WebGL 2 绘制与像素回读','检查硬件加速和显卡驱动。重启浏览器后再测，勿重装无关软件。');
 }
 if(mix){
   const python=process.env.PYTHON||(windows?'python':'python3');
   const py=jsonQuery(python,['-B','-c',pythonProbe]);
   check(py.py3===true,'Python 3.10+',windows?'从 python.org 安装并在独立制作目录执行 py -3 -m venv .venv。':
     '安装 Python 3.10+，在独立制作目录执行 python3 -m venv .venv。');
   const absent=[];
   if(py.py3===true){
     for(const key of ['numpy','scipy','soundfile']){
       if(!py[key])absent.push(key);
       check(py[key]===true,key==='soundfile'?'soundfile（24 位 FLAC 与 WAV）':key,'按下方提示在制作环境补装。');
     }
   }
   if(absent.length||!py.py3){
     const wanted=py.py3?absent:['numpy','scipy','soundfile'];
     console.log('在已创建的独立虚拟环境运行 '+(windows?'.\\.venv\\Scripts\\python.exe':'.venv/bin/python')+' -m pip install '+wanted.join(' ')+'，再将 PYTHON 指向该解释器。');
   }
 }
 if(!web){
   const ffmpeg=process.env.FFMPEG_PATH||'ffmpeg',probe=process.env.FFPROBE_PATH||'ffprobe';
   const ff=args=>query(ffmpeg,['-nostdin','-hide_banner',...args]);
   const found=/^ffmpeg version\b/im.test(ff(['-version'])),hasProbe=/^ffprobe version\b/im.test(query(probe,['-version']));
   const install=mac?'已有 Homebrew 时运行 brew install ffmpeg。':windows?'从 https://ffmpeg.org/download.html 获取 Windows 构建并将 bin 加入当前 PATH。':apt?'可通过系统软件管理器安装 ffmpeg。':'请从系统软件源安装完整 FFmpeg。';
   check(found,'FFmpeg',install+' 已安装可指定 FFMPEG_PATH。');
   check(hasProbe,'ffprobe 媒体校验',install+' 已安装可指定 FFPROBE_PATH。');
   if(found){
     const encoders=ff(['-encoders']),filters=ff(['-filters']);
     const encoder=name=>new RegExp('^\\s*[VA]\\S{5}\\s+'+name+'\\s','m').test(encoders);
     const filter=name=>new RegExp('^\\s*\\S{3}\\s+'+name+'\\s','m').test(filters);
     const fix='请改用带此功能的完整 FFmpeg，用 FFMPEG_PATH 指定可执行文件。';
     check(encoder('libx264'),'libx264 视频编码',fix);
     check(encoder('aac'),'AAC 声音编码',fix);
     if(mix)check(filter('ebur128'),'ebur128 混音响度测量',fix);
     if(test&&hasProbe&&encoder('libx264')&&encoder('aac'))check(trialEncode(ffmpeg,probe),'短片试编码与音视频回读',fix);
     const software=encoder('libx265')&&/\byuv420p10le\b/.test(ff(['-h','encoder=libx265']));
     const hw=mac&&process.env.SOFTWARE_HEVC!=='1'&&encoder('hevc_videotoolbox')&&filter('colorspace')&&/\bp010le\b/.test(ff(['-h','encoder=hevc_videotoolbox']));
     const options=[];
     for(const [ok,codec,fmt] of [[hw,'hevc_videotoolbox','p010le'],[software,'libx265','yuv420p10le']]){
       if(!ok)continue;
       if(!test||ff(['-v','error','-f','lavfi','-i','color=size=2160x3840:rate=30','-frames:v','1','-c:v',codec,'-pix_fmt',fmt,'-profile:v','main10',...(codec==='libx265'?['-preset','ultrafast','-x265-params','pools=2:frame-threads=1']:[]),'-progress','pipe:1','-f','null','-']).includes('progress=end'))options.push(codec);
     }
     console.log('[可选] 4K HEVC Main 10 '+(options.length?(test?'单帧实测通过 ':'检测到 ')+options.join('、'):'不可用，仍可导出 1080p。'));
   }
 }
 if(!test)console.log('这是静态检查。加 --test 可实际验证当前进程的启动和渲染能力。');
 if(missing){
   process.exitCode=1;
   console.log('共 '+missing+' 项待处理。按 references/setup.md 只补缺项，回到同一终端复查。');
 }else console.log('本次所选流程检查通过。');
}
if(['--browser-probe','--browser-test'].includes(process.argv[2])){
 browserProbe(process.argv[2]==='--browser-test').then(r=>process.stdout.write(JSON.stringify(r))).catch(()=>process.exitCode=1);
}else main();
