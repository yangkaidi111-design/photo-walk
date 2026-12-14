// Build an offline winter album from a local JSON manifest. No network or npm.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(file,'utf8');
const source=name=>read(path.join(__dirname,name));
const encode=x=>JSON.stringify(x).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
const html=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function fail(message){throw Error(message)}
function build(manifest,target){
  if(!manifest||!target||!/[.]html?$/i.test(target))fail('用法  node make.cjs <manifest.json> <out.html>');
  const config=JSON.parse(read(manifest).replace(/^\uFEFF/,''));
  if(!config||typeof config!=='object'||Array.isArray(config))fail('清单应是 JSON 对象');
  const root=path.dirname(path.resolve(manifest));
  const label=(key,fallback)=> {
    const s=config[key]??fallback;
    if(typeof s!=='string')fail(key+' 应为文本');
    return s.replace(/[\u0000-\u001f\u007f]/g,' ').trim()||fallback;
  };
  const existing=config.existingProject===true;
  if(config.existingProject!==undefined&&typeof config.existingProject!=='boolean')fail('existingProject 必须是布尔值。仅重制旧项目时使用 true');
  const extras=config.extras??[];
  if(!Array.isArray(extras)||extras.length>4)fail('extras 应为数组，最多放四张不同角度的照片');
  if(!existing&&extras.length<2)fail('新片至少需要三张同地点、不同角度的照片。请提供 entry 主图和 extras 中的 2 至 4 张补充照片，建议共 3 至 5 张。有视频可另作空间参考。');
  const title=label('title','冬日雪谷'),place=label('place',existing?title:'');
  if(!place)fail('请填写 place，大致地名即可。不便透露时可写「地点未提供，按画面作艺术演绎」。');
  const ending=label('ending','signature');
  if(!['signature','album','clean'].includes(ending))fail('ending 请选择 signature、album 或 clean');
  const meta={
    title,subtitle:label('subtitle','雪山与松林'),credit:label('credit','三维旅行相册'),
    displayPlace:label('displayPlace','冬日雪谷'),ending,wordmark:label('wordmark','SNOW VALLEY'),
    prompt:label('prompt','带我走进这张照片。'),
    question:label('question','Is this real?'),
    reveal:label('reveal','I can still hear the snow.')
  };
  const assets={},labels=['原景','雾效','日光','柔粉','蓝调','极光'];
  const cache=new Map();
  function importPhoto(id,file){
    if(typeof file!=='string'||!file.trim()||/^(?:[a-z]+:|[\\/])/i.test(file)||path.isAbsolute(file))fail(id+' 需要相对于清单的本地图片路径');
    const resolved=path.resolve(root,file);
    if(cache.has(resolved))return cache.get(resolved);
    if(!fs.statSync(resolved).isFile())fail(id+' 不是普通文件');
    const photo=require('./read-photo.cjs')(fs.readFileSync(resolved),id);
    photo.id=id;
    assets[id]='data:image/'+photo.mime+';base64,'+photo.data.toString('base64');
    cache.set(resolved,photo);
    return photo;
  }
  if(!config.entry||!config.dawn)fail('需要 entry 相册主图和 dawn 横向雪谷底图。光景底图不计入 extras 的角度照片。');
  const pan=importPhoto('dawn',config.dawn);
  if(Math.abs(pan.w/pan.h-1.5)>.035)fail('dawn 应为 3:2 横向雪谷，请根据上方天空、中间雪山、下方远林的构图预裁切。');
  if(pan.w<1200)console.warn('远景分辨率偏小，建议以 1536 × 1024 或更高分辨率制作。');
  const key={pan:pan.id,cover:importPhoto('entry',config.entry).id};
  for(const field of ['day','night','aurora']){
    if(!config[field])continue;
    const image=importPhoto(field,config[field]);
    if(image.w!==pan.w||image.h!==pan.h)fail(field+' 必须与 dawn 同尺寸、同视角且已对齐');
    if(['pan','day','night'].some(k=>key[k]&&assets[key[k]]===assets[image.id])){
      console.warn(field+' 与已有底图重复，略过这一档');
      if(image.id===field){cache.delete(path.resolve(root,config[field]));delete assets[field]}
      continue;
    }
    key[field]=image.id;
  }
  const ids=[0,1,...(key.day?[2]:[]),...(key.night?[3,4]:[]),...(key.aurora?[5]:[])];
  // Compare the actual payloads after the image reader has removed metadata.
  // A renamed file, symlink or metadata-only copy is still the same view.
  const used=new Map([[assets[key.cover],'entry']]);
  for(const field of ['pan','day','night','aurora']){
    const image=assets[key[field]];
    if(image&&!used.has(image))used.set(image,field==='pan'?'dawn':field);
  }
  const roll=extras.map((file,i)=>{
    const name='extra'+(i+1),image=importPhoto(name,file),payload=assets[image.id];
    if(used.has(payload))fail('extras['+i+'] 与 '+used.get(payload)+' 重复。请提供同地点不同角度的照片，不能用主图副本或对齐光景图凑数。');
    used.set(payload,'extras['+i+']');key[name]=image.id;
    return name;
  });
  // Missing maps may reuse a base texture, never another camera angle.
  key.polar=key.aurora||key.night||key.pan;
  key.day=key.day||key.pan;key.night=key.night||key.pan;
  const options={...meta,key,ids,labels,extras:roll};
  const license=source('vendor/LICENSE');
  const list=['vendor/three.min.js',...['forest','brush','sound','view','mist','optics','land','action','lodges','villagetrees','village','ridge','air','liquid','ending','album','meshflash','film','ui','start'].map(n=>'src/'+n+'.js')];
  const script=js=>'<script>\n'+js.replace(/<\/script/gi,'<\\/script')+'\n</script>';
  const boot='window.albumReady=false;window.albumDuration=50;\nconst WINTER='+encode(options)+';\nconst assets='+encode(assets)+';';
  const result=source('src/base.html')
    .replace('<head>',()=>'<head><!--\n'+license+'\n-->')
    .replaceAll('%%TITLE%%',()=>html(meta.title))
    .replaceAll('%%SUBTITLE%%',()=>html(meta.subtitle))
    .replace('<!--code-->',()=>[script(boot),...list.map(name=>script(source(name)))].join('\n'));
  if(path.resolve(manifest)===path.resolve(target)||cache.has(path.resolve(target)))fail('输出不能覆盖清单或素材');
  fs.mkdirSync(path.dirname(path.resolve(target)),{recursive:true});
  fs.writeFileSync(target,result,{flag:'wx'});
  console.log('已生成单文件三维相册，时长 50 秒。可用光景为 '+ids.map(i=>labels[i]).join('、')+'。雾效、柔粉为模拟调色，飞行使用程序建模。');
}
try{build(...process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1}
