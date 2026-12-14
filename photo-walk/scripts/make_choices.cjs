#!/usr/bin/env node
// Compile an offline choice sheet from an assistant's observations. No network, no photo recognition.
'use strict';
const fs=require('node:fs'),path=require('node:path'),readPhoto=require('../assets/winter/read-photo.cjs');
const valid=(ok,text)=>{if(!ok)throw Error(text)};
const str=s=>typeof s==='string'&&s.trim().length>0;
function prepare(c,dir){
 valid(c&&['indoor','ground','mixed','aerial'].includes(c.route),'请填写适合素材的路线。');
 valid(c.intro===undefined||typeof c.intro==='boolean','intro 必须是布尔值。完整展示片默认含片头。');
 valid([c.title,c.evidence,c.limit].every(str),'缺少主题、照片依据或范围。');
 const air=['high','top','orbit','dive','fpv'],ground=['look','walk','interact'];
 const kinds=c.route==='mixed'?[...air,'land',...ground]:c.route==='aerial'?air:ground;
 valid(Array.isArray(c.moves)&&c.moves.length&&c.moves.every(a=>Array.isArray(a)&&kinds.includes(a[0])&&str(a[1])&&str(a[2])),'镜头与可到达范围不符，或缺少名称和说明。');
 valid(Array.isArray(c.options)&&c.options.length>=1&&c.options.length<=4&&c.options.every(a=>a&&str(a.title)&&Array.isArray(a.picks)&&a.picks.length&&new Set(a.picks).size===a.picks.length&&a.picks.every(n=>Number.isInteger(n)&&c.moves[n])),'请核对推荐方案与镜头编号。');
 valid(Array.isArray(c.moods)&&c.moods.length&&c.moods.every(m=>Array.isArray(m)&&m.length>=3&&m.every(str)),'每组光景要有组名和至少两个状态。');
 const moods=c.moods.map(group=>group.map(s=>s.trim()));
 valid(moods.every(m=>new Set(m.slice(1)).size===m.length-1),'同组光景名称不能重复，请提供至少两种不同状态。');
 let poster='';
 if(c.entry){
   valid(str(c.entry)&&!path.isAbsolute(c.entry)&&!c.entry.split(/[\\/]/).includes('..')&&!/^[a-z]+:/i.test(c.entry),'仅嵌入本项目内获准显示的本地照片。');
   const target=fs.realpathSync(path.resolve(dir,c.entry));valid(!path.relative(fs.realpathSync(dir),target).startsWith('..'),'请使用项目内的照片。');
   const p=readPhoto(fs.readFileSync(target),'预览图');
   poster='data:image/'+p.mime+';base64,'+p.data.toString('base64');
 }
 // Use the reviewed coverage and edge risks, never infer geometry from a place name.
 const levels=c.moves.map(([kind])=>air.includes(kind)?'air':kind==='land'?'land':'ground');
 const {viewSupport='continuous',edgeRisk=[]}=c;
 valid(['continuous','limited'].includes(viewSupport),'viewSupport 请选择 continuous 或 limited。');
 valid(Array.isArray(edgeRisk)&&edgeRisk.every(pair=>Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&pair.every(i=>Number.isInteger(i)&&c.moves[i])&&levels[pair[0]]===levels[pair[1]]),'edgeRisk 应列出同类视角间可能拉伸的镜头编号对。');
 const suggested=new Set();
 for(const [a,b] of edgeRisk){suggested.add(a+'-'+b);suggested.add(b+'-'+a)}
 if(viewSupport==='limited')c.moves.forEach(([kind],a)=>{
   if(kind==='top')levels.forEach((level,b)=>{
     if(level==='air'&&c.moves[b][0]!=='top'){suggested.add(a+'-'+b);suggested.add(b+'-'+a)}
   });
 });
 return {title:c.title,location:str(c.location)?c.location.trim():'',evidence:c.evidence,limit:c.limit,route:c.route,moves:c.moves.map(a=>a.slice(0,3)),levels,viewSupport,suggested:[...suggested],options:c.options.map(({title,picks})=>({title,picks})),moods,poster,intro:c.intro!==false};
}
function make(src,out){
 valid(src&&out&&/\.html?$/i.test(out),'用法  node scripts/make_choices.cjs brief.json choices.html');
 const data=JSON.parse(fs.readFileSync(src,'utf8').replace(/^\uFEFF/,''));
 const clean=(Array.isArray(data)?data:[data]).map(c=>prepare(c,path.dirname(path.resolve(src))));
 valid(clean.length>0,'没有方案。');
 const template=fs.readFileSync(path.join(__dirname,'../assets/choices.html'),'utf8');
 fs.writeFileSync(out,template.replace('/*CHOICES*/[]',()=>JSON.stringify(clean).replace(/</g,'\\u003c')),{flag:'wx'});
 console.log('已制作本地选镜页。选项由助手看图后提供，未开始制作影片。');
}
if(require.main===module)try{make(...process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1}
module.exports={make,prepare};
