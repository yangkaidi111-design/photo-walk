#!/usr/bin/env node
/* Offline album export. Node 18+, existing Playwright/Chromium and FFmpeg with libx264. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createRequire} = require('node:module');
const {pathToFileURL} = require('node:url');
const {spawn, spawnSync} = require('node:child_process');

const help = `用法
  node render_album.cjs <album.html> <out.mp4> [--width 1080] [--fps 30]
                        [--audio score.wav] [--from 0] [--seconds 时长]

导出 9:16 竖屏 H.264 MP4，宽度须为 18 的正整数倍。默认导出至相册末尾。
--from 和 --seconds 均以秒为单位。输出时长不足整帧时向上取整。
--audio 使用以相册开头为零点的配乐，按同一时间线裁切，短缺部分补静音。
不传 --audio 时导出无声视频。现有文件不会被覆盖。

需要 Node.js 18+、本地 Playwright 和 Chromium、支持 libx264 的 FFmpeg。
可通过 NODE_PATH、CHROME_PATH 和 FFMPEG_PATH 指定本地依赖。不会下载安装软件。
`;
function check(test, message) {
  if (!test) throw Error(message);
}
function inputFile(name, label) {
  const p = path.resolve(name);
  check(fs.statSync(p, {throwIfNoEntry:false})?.isFile(), label+'文件不存在或不是常规文件 '+p);
  return p;
}
function settings(argv) {
  check(argv.length >= 2 && !argv[0].startsWith('--') && !argv[1].startsWith('--'), help);
  const opts = {};
  for (let i=2;i<argv.length;i+=2) {
    const key = argv[i];
    check(['--width','--fps','--audio','--from','--seconds'].includes(key),'未知选项 '+key);
    check(!Object.hasOwn(opts,key),'选项重复 '+key);
    check(argv[i+1] && !argv[i+1].startsWith('--'),'缺少选项值 '+key);
    opts[key] = argv[i+1];
  }
  const html=inputFile(argv[0],'相册'), out=path.resolve(argv[1]);
  check(/\.mp4$/i.test(out),'输出文件名应以 .mp4 结尾');
  check(!fs.lstatSync(out,{throwIfNoEntry:false}),'输出已存在，请改用新文件名 '+out);
  const width=Number(opts['--width']??1080), height=width/9*16;
  const fps=Number(opts['--fps']??30), from=Number(opts['--from']??0);
  const seconds=opts['--seconds']===undefined?null:Number(opts['--seconds']);
  check(Number.isInteger(width)&&width>0&&width%18===0&&height<=65535,
        '宽度应为 18 的正整数倍，且竖屏高度须在 JPEG 尺寸范围内');
  check(Number.isFinite(fps)&&fps>0,'帧率须为正数');
  check(Number.isFinite(from)&&from>=0,'起点须为非负秒数');
  check(seconds===null||(Number.isFinite(seconds)&&seconds>0),'片段时长须为正数');
  const audio=opts['--audio']?inputFile(opts['--audio'],'音频'):null;
  return {html,out,width,height,fps,from,seconds,audio};
}
const {browser:playwright}=require('./local_browser.cjs');
function jpeg(value,width,height,index) {
  const tag='第 '+index+' 帧';
  check(typeof value==='string',tag+' 的 albumFrame(t) 返回值应为 JPEG 的 base64 字符串');
  let encoded=value.trim();
  if (/^data:/i.test(encoded)) {
    const prefix=/^data:image\/jpe?g;base64,/i.exec(encoded);
    check(prefix,tag+' 的 data URL 不是 JPEG');
    encoded=encoded.slice(prefix[0].length);
  }
  const buf=Buffer.from(encoded,'base64');
  check(buf.length>=12&&buf.readUInt16BE(0)===0xffd8&&buf.readUInt16BE(buf.length-2)===0xffd9,
        tag+' 缺少完整的 JPEG 数据');
  // Reject mismatched dimensions instead of silently upscaling the canvas.
  for (let i=2;i+9<buf.length;) {
    if (buf[i++]!==0xff) break;
    while (buf[i]===0xff) i++;
    const marker=buf[i++];
    if (marker===0xda||marker===0xd9||i+7>buf.length) break;
    const size=buf.readUInt16BE(i);
    if (size<2||i+size>buf.length) break;
    if (marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker)) {
      const h=buf.readUInt16BE(i+3), w=buf.readUInt16BE(i+5);
      check(w===width&&h===height,tag+' 实际为 '+w+'×'+h+'，应为 '+width+'×'+height+'。请检查页面的 w 参数和画布尺寸。');
      return buf;
    }
    i+=size;
  }
  throw Error(tag+' 无法读取 JPEG 尺寸');
}
const ffmpeg = process.env.FFMPEG_PATH||'ffmpeg';
function testEncoder(audio) {
  const probe=spawnSync(ffmpeg,['-hide_banner','-encoders'],{encoding:'utf8',timeout:15000});
  if (probe.error) throw Error('无法运行 FFmpeg，请检查 PATH 或 FFMPEG_PATH。'+probe.error.message);
  check(probe.status===0&&/\blibx264\s/.test(probe.stdout),'FFmpeg 缺少 libx264 视频编码器');
  if (audio) check(/\baac\s/.test(probe.stdout),'FFmpeg 缺少 AAC 音频编码器');
}
function writer(opts,file,count) {
  const {fps,from,audio}=opts, duration=(count/fps).toFixed(9);
  const args=['-hide_banner','-loglevel','error','-xerror','-nostdin','-n','-nostats','-progress','pipe:1',
    '-f','image2pipe','-framerate',String(fps),'-c:v','mjpeg','-i','pipe:0'];
  if (audio) args.push('-ss',String(from),'-i',audio);
  args.push('-map','0:v:0','-c:v','libx264','-preset','medium','-crf','16',
    '-vf','scale=iw:ih:flags=lanczos+accurate_rnd:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
    '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709');
  if (audio) args.push('-map','1:a:0','-af','asetpts=PTS-STARTPTS,apad','-c:a','aac','-b:a','256k','-ar','48000','-ac','2');
  else args.push('-an');
  args.push('-t',duration,'-map_metadata','-1','-movflags','+faststart',file);
  const child=spawn(ffmpeg,args,{stdio:['pipe','pipe','pipe'],windowsHide:true});
  let error='', progress='', closed=false;
  child.stdout.on('data',d=>progress=(progress+d.toString()).slice(-4096));
  child.stderr.on('data',d=>error=(error+d.toString()).slice(-4096));
  child.on('error',e=>{error=e.message});
  child.stdin.on('error',()=>{}); // EPIPE is reported by the write callback with encoder stderr.
  const finished=new Promise(resolve=>child.once('close',(code,signal)=>{closed=true;resolve({code,signal})}));
  async function close() {
    if (!closed) child.stdin.end();
    const {code,signal}=await finished;
    check(code===0,'FFmpeg 导出失败 '+(error.trim()||signal||code));
    const n=[...progress.matchAll(/^frame=\s*(\d+)/gm)].at(-1)?.[1];
    check(Number(n)===count&&progress.includes('progress=end'),'视频帧数不符，预期 '+count+'，实际 '+(n??'未知'));
  }
  async function write(frame) {
    if (closed) throw Error('FFmpeg 意外退出 '+error.trim());
    try {
      await new Promise((resolve,reject)=>child.stdin.write(frame,e=>e?reject(e):resolve()));
    } catch(e) {
      if (e.code==='EPIPE'||child.exitCode!==null) await finished;
      throw Error('FFmpeg 未能接收画面 '+(error.trim()||e.message));
    }
  }
  async function stop() {
    if (closed) return;
    child.stdin.destroy();
    child.kill('SIGTERM');
    const timer=setTimeout(()=>{if(!closed)child.kill('SIGKILL')},2000);
    await finished;clearTimeout(timer);
  }
  return {write,close,stop};
}
function timeout(promise,ms,message) {
  let timer;
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms)})])
    .finally(()=>clearTimeout(timer));
}
function publish(temp,out) {
  try { fs.linkSync(temp,out); }
  catch(e) {
    if (e.code==='EEXIST') throw Error('导出期间出现同名文件，未覆盖 '+out);
    if (!['EPERM','ENOTSUP','ENOSYS','EXDEV','EOPNOTSUPP'].includes(e.code)) throw e;
    fs.copyFileSync(temp,out,fs.constants.COPYFILE_EXCL);
  }
}
async function main() {
  const argv=process.argv.slice(2);
  if (argv.includes('--help')||argv.includes('-h')) { console.log(help); return; }
  const opts=settings(argv),{html,out,width,height,fps,from,seconds,audio}=opts;
  const chromium=playwright();
  testEncoder(audio);
  const url=pathToFileURL(html);
  url.searchParams.set('render','1');url.searchParams.set('w',String(width));
  const args=['--disable-background-networking','--disable-renderer-backgrounding','--disable-sync','--disable-extensions','--enable-webgl'];
  if (process.env.SOFTWARE_GL==='1') args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
  let browser,encoder,folder,temp;
  const stop=new AbortController(),abort=error=>stop.abort(error);
  function interrupt(signal) {
    process.exitCode=signal==='SIGINT'?130:143;
    abort(Error('已取消导出 '+signal));
  }
  process.once('SIGINT',interrupt);process.once('SIGTERM',interrupt);
  // A permanently pending promise would retain every resolved JPEG. Remove
  // the cancellation hook as soon as each individual operation completes.
  const guard=p=>new Promise((resolve,reject)=>{
    const cancel=()=>reject(stop.signal.reason);
    stop.signal.addEventListener('abort',cancel,{once:true});
    if(stop.signal.aborted)cancel();
    p.then(resolve,reject).finally(()=>stop.signal.removeEventListener('abort',cancel));
  });
  try {
    try {
      browser=await chromium.launch({headless:true,args,executablePath:process.env.CHROME_PATH||undefined,timeout:30000,
        handleSIGINT:false,handleSIGTERM:false});
    } catch (e) {
      throw Error('无法启动本地 Chromium。可将 CHROME_PATH 指向已安装的浏览器。'+e.message.split('\n')[0]);
    }
    if (stop.signal.aborted) throw stop.signal.reason;
    const context=await guard(browser.newContext({viewport:{width,height},deviceScaleFactor:1,offline:true,
      acceptDownloads:false,serviceWorkers:'block'}));
    const page=await guard(context.newPage());
    const blocked=new Set();
    await context.route('**/*',route=>{
      const request=route.request(),src=request.url();
      if (src===url.href||/^(data|blob):/i.test(src)) return route.continue();
      blocked.add(src.split(':')[0]);return route.abort('blockedbyclient');
    });
    page.on('pageerror',e=>abort(Error('页面脚本出错 '+e.message)));
    page.on('crash',()=>abort(Error('页面渲染进程意外终止')));
    page.on('dialog',dialog=>dialog.dismiss().catch(()=>{}));
    await guard(page.goto(url.href,{waitUntil:'domcontentloaded',timeout:30000}));
    try {
      await guard(page.waitForFunction(()=>window.albumReady===true||Boolean(window.albumError),null,{timeout:60000}));
    } catch(e) {
      if (e.name!=='TimeoutError') throw e;
      throw Error('页面初始化超时。请检查 window.albumReady 和离线素材。'+(blocked.size?'已阻止外部请求 '+[...blocked].join('、'):''));
    }
    const spec=await guard(page.evaluate(()=>({duration:window.albumDuration,frame:typeof window.albumFrame,err:String(window.albumError||'')})));
    check(!spec.err,'页面初始化失败 '+spec.err);
    check(Number.isFinite(spec.duration)&&spec.duration>0,'window.albumDuration 应返回有效的总秒数');
    check(spec.frame==='function','缺少 window.albumFrame(t) 渲染函数');
    check(from<spec.duration,'起点超出相册时长 '+spec.duration+' 秒');
    const length=seconds??spec.duration-from;
    check(from+length<=spec.duration+1e-7,'请求的片段超出相册时长 '+spec.duration+' 秒');
    const count=Math.max(1,Math.ceil(length*fps-1e-8));
    check(Number.isSafeInteger(count),'帧数超出可用范围');
    fs.mkdirSync(path.dirname(out),{recursive:true});
    folder=fs.mkdtempSync(path.join(path.dirname(out),'.album-'));
    temp=path.join(folder,'video.mp4');
    encoder=writer(opts,temp,count);
    const start=Date.now();
    let next=0;
    for (let i=0;i<count;i++) {
      const data=await guard(timeout(page.evaluate(t=>window.albumFrame(t),from+i/fps),60000,'第 '+i+' 帧渲染超时'));
      const frame=jpeg(data,width,height,i);
      await guard(timeout(encoder.write(frame),60000,'FFmpeg 等待写入第 '+i+' 帧超时'));
      if (i===0||i+1===count||Date.now()>=next) {
        console.error('渲染 '+(i+1)+' / '+count+' 帧，耗时 '+((Date.now()-start)/1000).toFixed(1)+' 秒');
        next=Date.now()+5000;
      }
    }
    await guard(timeout(encoder.close(),120000,'FFmpeg 封装视频超时'));
    check(fs.statSync(temp).size>0,'FFmpeg 未生成有效视频');
    publish(temp,out);
    console.log('已导出 '+out+'，'+width+'×'+height+'，'+fps+' fps，'+count+' 帧，'+(count/fps).toFixed(3)+' 秒');
  } finally {
    await Promise.allSettled([encoder?.stop(),browser?.close()]);
    if (temp&&fs.existsSync(temp)) fs.unlinkSync(temp);
    if (folder) fs.rmdirSync(folder);
    process.removeListener('SIGINT',interrupt);process.removeListener('SIGTERM',interrupt);
  }
}
main().catch(e=>{console.error('导出失败。'+e.message);if(!process.exitCode)process.exitCode=1});
