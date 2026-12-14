#!/usr/bin/env node
/* Offline album builder. Node.js 18+, FFmpeg, optional macOS sips for HEIC. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');

const assets=path.resolve(__dirname,'../assets');
const ffmpeg=process.env.FFMPEG_PATH||'ffmpeg';
const help='用法  node scripts/make_album.cjs plan.json out.html';
const token='__ALBUM_DATA__';
const photos=/\.(jpe?g|jpe|jfif|png|webp|bmp|tiff?|gif|avif|heic|heif)$/i;
function check(ok,message) { if(!ok)throw Error(message); }
function object(v) { return v!==null&&typeof v==='object'&&!Array.isArray(v); }
function text(value,label,required=false) {
  if(value===undefined&&!required)return '';
  check(typeof value==='string'&&(!required||value.trim()),label+' 应为'+(required?'非空':'')+'文字');
  return value;
}
function local(base,value,pattern,label) {
  text(value,label,true);
  const drive=process.platform==='win32'&&/^[a-z]:[\\/]/i.test(value);
  check(!/^[\\/]{2}/.test(value)&&(!/^[a-z][a-z0-9+.-]*:/i.test(value)||drive),
    label+' 只接受本地文件路径');
  check(pattern.test(value),label+' 的文件格式不支持');
  const file=path.resolve(base,value);
  check(fs.statSync(file,{throwIfNoEntry:false})?.isFile(),label+' 文件不存在或不是常规文件 '+file);
  return file;
}
// Escape HTML parser delimiters and JavaScript line separators. Never treat
// user content as a regular-expression replacement string or template code.
function json(value) {
  return JSON.stringify(value).replace(/[<>&`$\u2028\u2029]/g,
    c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
}
function media(args,label,limit) {
  const r=spawnSync(ffmpeg,['-nostdin','-hide_banner','-v','error','-protocol_whitelist','file,pipe',...args],
    {maxBuffer:limit,timeout:120000,windowsHide:true});
  if(r.error?.code==='ENOENT')throw Error('找不到 FFmpeg，请检查 PATH 或 FFMPEG_PATH。');
  if(r.error)throw Error(label+' 处理失败 '+r.error.message);
  check(r.status===0&&r.stdout.length,label+' 无法解码，请检查文件。'+r.stderr.toString().slice(-300));
  return r.stdout;
}
// FFmpeg produces a fresh baseline JPEG. Discard APP records, embedded
// thumbnails, EXIF, ICC profiles and comments before the image scan.
function stripMetadata(buf,label) {
  check(buf.length>=12&&buf.readUInt16BE(0)===0xffd8&&buf.readUInt16BE(buf.length-2)===0xffd9,
    label+' 不是完整的 JPEG');
  const chunks=[buf.subarray(0,2)];
  for(let i=2;i+4<buf.length;){
    const start=i;
    if(buf[i++]!==0xff)break;
    while(buf[i]===0xff)i++;
    const marker=buf[i++];
    if(marker===0xda)return Buffer.concat([...chunks,buf.subarray(start)]);
    if(i+2>buf.length)break;
    const n=buf.readUInt16BE(i);
    if(n<2||i+n>buf.length)break;
    i+=n;
    if((marker<0xe0||marker>0xef)&&marker!==0xfe)chunks.push(buf.subarray(start,i));
  }
  throw Error(label+' JPEG 结构异常');
}
function photoBytes(file,label,tmp) {
  // Force single-image input so names like 2024%03d.jpg cannot expand into a sequence.
  const source=['-f','image2','-pattern_type','none'];
  const convert=input=>media([...input,'-map','0:v:0','-frames:v','1','-an','-sn','-dn',
    '-map_metadata','-1','-map_chapters','-1',
    '-vf',"scale='min(2560,iw)':'min(2560,ih)':force_original_aspect_ratio=decrease:flags=lanczos+accurate_rnd,setsar=1,format=yuvj444p",
    '-c:v','mjpeg','-q:v','2','-flags:v','+bitexact','-f','image2pipe','pipe:1'],label,64*1024*1024);
  if(!/\.(heic|heif|avif)$/i.test(file))return stripMetadata(convert([...source,'-i',file]),label);
  // Prefer the system HEIF decoder on macOS. The intermediate TIFF never
  // enters the album. Elsewhere use the local FFmpeg's ISO image decoder.
  if(process.platform==='darwin'&&!/\.avif$/i.test(file)) {
    const tiff=path.join(tmp,'decoded.tiff');
    try {
      const converted=spawnSync('sips',['-s','format','tiff',file,'--out',tiff],{timeout:60000});
      if(converted.status===0&&fs.existsSync(tiff))return stripMetadata(convert([...source,'-i',tiff]),label);
    } finally { if(fs.existsSync(tiff))fs.unlinkSync(tiff); }
  }
  try{return stripMetadata(convert(['-f','mov','-i',file]),label)}
  catch(e){throw Error(e.message+' 可先将这张照片导出为普通 JPG 或 PNG。')}
}
function soundtrack(file) {
  if(!file)return '';
  // Keep the original MP3 frames without embedding its tags or cover art.
  const buf=media(['-f','mp3','-i',file,'-map','0:a:0','-vn','-sn','-dn','-map_metadata','-1',
    '-map_chapters','-1','-c:a','copy','-id3v2_version','0','-write_id3v1','0','-write_xing','0',
    '-f','mp3','pipe:1'],'配乐',256*1024*1024);
  return 'data:audio/mpeg;base64,'+buf.toString('base64');
}
function planData(file) {
  const base=path.dirname(file);
  let input;
  try{input=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))}
  catch(e){throw Error('无法读取计划 JSON，请检查语法和文件编码。'+e.message)}
  check(object(input)&&['trip','year'].includes(input.kind),'kind 必须为 trip 或 year');
  const info={kind:input.kind,title:text(input.title,'相册标题',true),subtitle:text(input.subtitle,'副标题'),
    closing:text(input.closing,'结尾文字'),seconds:input.seconds===undefined?4:input.seconds,
    textMode:input.textMode===undefined?'inside':input.textMode};
  check(Number.isFinite(info.seconds)&&info.seconds>0,'seconds 应为正数');
  check(['inside','none','all'].includes(info.textMode),'textMode 应为 inside、none 或 all');
  const cover=input.cover===undefined||input.cover===''?null:local(base,input.cover,photos,'封面');
  check(Array.isArray(input.chapters)&&input.chapters.length,'请至少填写一个章节');
  const chapters=input.chapters.map((ch,i)=>{
    const chapter='第 '+(i+1)+' 章';
    check(object(ch),chapter+' 应为对象');
    const info={title:text(ch.title,chapter+'标题',true),when:text(ch.when,chapter+'时间'),caption:text(ch.caption,chapter+'说明')};
    const walk=ch.walk===undefined||ch.walk===''?null:local(base,ch.walk,/\.html?$/i,chapter+'互动页面');
    check(Array.isArray(ch.photos)&&ch.photos.length,chapter+' 需要至少一张照片');
    const items=ch.photos.map((photo,j)=>{
      const label=chapter+'第 '+(j+1)+' 张照片';
      const p=typeof photo==='string'?{file:photo}:photo;
      check(object(p),label+' 应为路径或照片对象');
      const file=local(base,p.file,photos,label);
      const focus=p.focus===undefined?[.5,.5]:p.focus,fit=p.fit===undefined?'auto':p.fit;
      check(Array.isArray(focus)&&focus.length===2&&focus.every(v=>Number.isFinite(v)&&v>=0&&v<=1),
        label+' 的 focus 应为两个 0 至 1 之间的数字');
      check(['auto','contain','cover'].includes(fit),label+' 的 fit 应为 auto、contain 或 cover');
      return {file,label,note:text(p.note,label+'注释'),focus,fit};
    });
    return {info,walk,items};
  });
  const music=input.music===false?null:input.music===undefined?
    local(assets,'music.mp3',/\.mp3$/i,'默认配乐'):local(base,input.music,/\.mp3$/i,'配乐');
  return {info,cover,chapters,music};
}
function publish(temp,out) {
  try{fs.linkSync(temp,out)}
  catch(e){
    if(e.code==='EEXIST')throw Error('目标已存在，请选择新文件名。');
    if(!['EPERM','ENOTSUP','ENOSYS','EOPNOTSUPP','EXDEV'].includes(e.code))throw e;
    fs.copyFileSync(temp,out,fs.constants.COPYFILE_EXCL);
  }
}
function main() {
  const args=process.argv.slice(2);
  if(args.includes('--help')||args.includes('-h')){console.log(help);return}
  check(args.length===2,help);
  const planFile=local(process.cwd(),args[0],/\.json$/i,'计划');
  const out=path.resolve(args[1]);
  check(/\.html?$/i.test(out),'请指定 .html 输出文件');
  check(!fs.lstatSync(out,{throwIfNoEntry:false}),'输出已存在，请改用新文件名 '+out);
  const template=fs.readFileSync(local(assets,'album.html',/\.html$/i,'相册模板'),'utf8');
  const at=template.indexOf(token);
  check(at!==-1&&template.lastIndexOf(token)===at,'模板中应恰好有一个 '+token+' 占位符');
  const plan=planData(planFile);
  const dir=path.dirname(out);
  fs.mkdirSync(dir,{recursive:true});
  const tmp=fs.mkdtempSync(path.join(dir,'.album-build-'));
  const dest=path.join(tmp,'album.html');
  let fd;
  try{
    fd=fs.openSync(dest,'wx');
    const write=s=>fs.writeFileSync(fd,s,'utf8');
    const photoSrc=(file,label)=>'data:image/jpeg;base64,'+photoBytes(file,label,tmp).toString('base64');
    // Serialize incrementally so a long yearly album need not fit into one
    // JavaScript string. Only the selected public fields are written.
    write(template.slice(0,at));
    // Keep the optional cover separate so opening page one shows its original photo.
    const cover=plan.cover?photoSrc(plan.cover,'封面'):'';
    write(json({...plan.info,cover}).slice(0,-1)+',"chapters":[');
    let count=0;
    plan.chapters.forEach(({info,walk,items},i)=>{
      // An explicitly supplied trusted offline page is preserved verbatim.
      const page=walk?fs.readFileSync(walk).toString('base64'):'';
      check(!walk||page,'第 '+(i+1)+' 章互动页面为空');
      write((i?',':'')+json({...info,walk:page}).slice(0,-1)+',"photos":[');
      items.forEach(({file,label,note,focus,fit},j)=>{
        const src=photoSrc(file,label);
        write((j?',':'')+json({src,note,focus,fit}));
        count++;
      });
      write(']}');
      console.error('已处理 '+(i+1)+' / '+plan.chapters.length+' 章，共 '+count+' 张照片');
    });
    write('],"music":'+json(soundtrack(plan.music))+'}');
    write(template.slice(at+token.length));
    fs.closeSync(fd);fd=undefined;
    publish(dest,out);
    console.log('相册已生成 '+out);
  }finally{
    if(fd!==undefined)fs.closeSync(fd);
    if(fs.existsSync(dest))fs.unlinkSync(dest);
    fs.rmdirSync(tmp);
  }
}
try{main()}catch(e){console.error('制作失败。'+e.message);process.exitCode=1}
