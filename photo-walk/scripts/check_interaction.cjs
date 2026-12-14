'use strict';

const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {browser}=require('./local_browser.cjs');
async function verify(browser,url,touch) {
  const page=await browser.newPage({offline:true,serviceWorkers:'block',acceptDownloads:false,
    hasTouch:touch,isMobile:touch,viewport:touch?{width:390,height:844}:{width:1280,height:900}});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  await page.route('**/*',r=>{
    const u=r.request().url();
    if(u===url||/^(blob|data):/.test(u))return r.continue();
    failures.push('有外部依赖');return r.abort();
  });
  await page.goto(url);
  const el=k=>page.locator('[data-walk-'+k+']');
  await el('scene').waitFor({state:'visible',timeout:10000});
  await page.waitForFunction(()=>typeof window.walkState==='function' &&
    !document.querySelector('#load:not(.hide)'));
  assert.equal(await page.locator('#sets + #summary, #moves, video:only-child').count(),0);
  const state=()=>page.evaluate(()=>window.walkState());
  const pause=ms=>page.waitForTimeout(ms);
  const pixels=()=>el('scene').evaluate(source=>{
    const c=document.createElement('canvas');c.width=48;c.height=48;
    const ctx=c.getContext('2d');
    ctx.drawImage(source,0,0,48,48);
    return Array.from(ctx.getImageData(0,0,48,48).data);
  });
  const reset=async()=>{if(touch)await el('reset').tap();else await el('reset').click();await pause(300)};
  await reset();
  const initial=await state(),names=initial.stops;
  assert(names.length>=2&&new Set(names).size===names.length);
  const track=await el('track').boundingBox(),knob=await el('knob').boundingBox();
  const y=knob.y+knob.height/2,x0=knob.x+knob.width/2;
  const cdp=touch?await page.context().newCDPSession(page):null;
  const send=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]});
  if(touch)await send('touchStart',x0);
  else{await page.mouse.move(x0,y);await page.mouse.down()}
  const move=async u=>{
    const x=track.x+u*track.width;
    if(touch)await send('touchMove',x);else await page.mouse.move(x,y);
    await pause(42);
    const s=await state(),b=await el('knob').boundingBox();
    assert(Math.abs(s.progress-u)<.035,'光景未跟随拖动');
    assert(Math.abs((b.x+b.width/2-track.x)/track.width-s.progress)<.025,'滑块与光景错位');
  };
  const n=4*(names.length-1);
  for(let i=1;i<=8;i++)await move(initial.progress*(1-i/8));
  let prev;
  for(let i=0;i<=n;i++){
    await move(i/n);
    if(i%4===0){
      await pause(250);
      const rgb=await pixels();
      if(prev)assert(rgb.reduce((v,p,j)=>v+Math.abs(p-prev[j]),0)/rgb.length>1,'相邻光景没有可见变化');
      prev=rgb;
    }
  }
  if(touch)await send('touchEnd');else await page.mouse.up();
  await pause(250);assert((await state()).progress>.97);
  await reset();
  const final=await state();
  assert.deepEqual(final.view,initial.view);
  assert(Math.abs(final.progress-initial.progress)<.01);
  assert.deepEqual(failures,[]);
  console.log(touch?'移动触屏':'桌面鼠标',names,'拖动、换景与复位通过');
  await page.close();
}
(async()=>{
  if(!/\.html?$/i.test(process.argv[2]||'')||!require('node:fs').statSync(process.argv[2]).isFile())throw Error('用法 node scripts/check_interaction.cjs 已审查的本地互动页.html');
  const engine=await browser().launch({headless:true,
    args:['--disable-background-networking','--disable-extensions','--enable-webgl',...(process.platform==='darwin'?['--use-angle=metal','--enable-gpu']:[])]});
  try{
    const url=pathToFileURL(process.argv[2]).href;
    for(const touch of [false,true])await verify(engine,url,touch);
  }finally{await engine.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
