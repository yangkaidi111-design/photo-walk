const modeNames=WINTER.labels;
const icons={
 vol:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/>',
 quiet:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
 cam:'<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01"/>',
 fly:'<path d="M4 5l6 5m4 0 6-5M4 19l6-5m4 0 6 5M8 10h8v4H8z"/><circle cx="4" cy="5" r="3"/><circle cx="20" cy="5" r="3"/><circle cx="4" cy="19" r="3"/><circle cx="20" cy="19" r="3"/>',
 start:'<path d="m7 4 13 8-13 8Z"/>',
 pause:'<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>',
 home:'<path d="M5 8a8 8 0 1 1-1 7M4 4v5h5"/>',
 snow:'<path d="M12 2v20M4 7l16 10M4 17 20 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m13 7-4 1 1 4M4 13l4 1-1 4m13-7-4-1 1-4"/>',
 hide:'<path d="M2 8V3h5M17 3h5v5M2 16v5h5m10 0h5v-5"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 seat:'<circle cx="14.5" cy="4.8" r="2.2"/><path d="M12 9 7 14.3q-.8 1.1.7 1.3l7.6-.6-4.1 5.3H6M11.5 9.5l4 3.4 4.5-.4"/>',
 stand:'<circle cx="12" cy="4.6" r="2.2"/><path d="M12 8v6m-5 7 5-7 5 7M5.5 12 12 8l6.5 4"/>',
 music:'<path d="M9 17V6l11-3v13M9 9l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.4"/><ellipse cx="17" cy="16" rx="3" ry="2.4"/>'
};
const svg=k=>'<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+icons[k]+'</svg>';
const btn=(id,icon,label,show=false)=>'<button aria-label="'+label+'" id="'+id+'" title="'+label+'">'+svg(icon)+(show?'<span>'+label+'</span>':'')+'</button>';
let muted=false,bgm=true,engaged=false,hiddenHud=false,tMsg=0,hiddenHelp=false;
function notice(msg,duration=1900){let a=q('hint');a.textContent=msg;a.classList.add('up');clearTimeout(tMsg);tMsg=setTimeout(()=>a.classList.remove('up'),duration)}
function wake(){
 if(!engaged){engaged=true;q('tip').hidden=true}
 if(!muted)audio.start()
}
function home(){
 controls.run=false;seatReturn=null;
 Object.assign(player,{x:.49,z:4.4,yaw:0,pitch:-.091,eye:1.59,sit:false,velocity:0,side:0,tilt:0,phase:.56,bob:0});view.yaw=0;view.pitch=-.091;player.fov=fovWanted=56;
}
function toggleHud(v){hiddenHud=v;q('hud').classList.toggle('vanish',v);q('recover').hidden=!v}
function snap(){
 sound('shutter');q('flash').animate([{opacity:.85},{opacity:0}],{duration:390});
 const a=document.createElement('a');a.href=q('gl').toDataURL('image/png');a.download='3D-'+modeNames[mode]+'-'+Date.now()+'.png';a.click();notice('已保存三维场景画面')
}
function showHelp(v){q('sheet').hidden=!v;if(v){controls.run=false;joy.x=joy.y=0;Object.keys(controls).forEach(k=>controls[k]=false)}}
function toggleSnow(){fresh=!fresh;q('snow').classList.toggle('on',fresh);notice(fresh?'开始飘雪　·　足迹会慢慢变浅':'雪停了')}
function mainAction(id){
 wake();
 if(film||airSolo){if(id==='vol'||id==='fsound'){muted=!muted;audio.setEnabled(!muted);q('fsound').innerHTML=q('vol').innerHTML=svg(muted?'quiet':'vol');return}if(airSolo)flyEnd();else finishFilm();return}
 switch(id){
 case 'vol':muted=!muted;audio.setEnabled(!muted);q('vol').innerHTML=svg(muted?'quiet':'vol');notice(muted?'已静音':'声音已开启');break;
 case 'bgm':bgm=!bgm;audio.setMusic(bgm);q('bgm').lastElementChild.textContent=bgm?'钢琴开启':'钢琴关闭';break;
 case 'start':startFilm();break;
 case 'fly':flyFromSnow();break;
 case 'seat':seat();break;
 case 'snap':snap();break;
 case 'snow':toggleSnow();break;
 case 'home':home();window.resetSunStrip?.();toMode(WINTER.ids[0]);weather(0,true);notice('回到雪坡起点');break;
 case 'hide':toggleHud(true);break;
 case 'recover':toggleHud(false);break;
 case 'info':showHelp(true);break;
 case 'ok':showHelp(false);break;
 case 'wobble':walkLevel=walkLevel===1?.45:walkLevel===0?1:0;q('wobble').textContent=walkLevel===1?'步伐起伏 · 自然':walkLevel?'步伐起伏 · 轻柔':'步伐起伏 · 关闭';break;
 }
}
function initialize(){
 let ui=q('hud');
 ui.innerHTML=`
 <style>
 #hud{z-index:3;text-shadow:0 1px 5px #10253b4d;font-size:clamp(12px,3.32cqw,19px)}
 #hud::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#06101c4d,transparent 17%,transparent 74%,#0a15283b);pointer-events:none}
 #hud svg{width:5.2cqw;height:5.2cqw;display:block}
 #hud button{display:flex;justify-content:center;align-items:center;gap:1.6cqw;min-height:9.5cqw;min-width:9.5cqw;background:#12213661;backdrop-filter:blur(17px);-webkit-backdrop-filter:blur(17px);border-radius:9cqw;box-shadow:inset 0 0 0 1px #fff3;color:#fff;white-space:nowrap}
 #hud button:active,#hud button.on{color:#152532;background:#fff}
 #top,#options,#strip,#tools,#coverbar,#exitfilm{position:absolute;display:flex;align-items:center;gap:1.55cqw}
 #top{top:max(4cqw,env(safe-area-inset-top));left:4.5cqw;right:4cqw}
 #brand{max-width:35cqw;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;margin-right:auto;font-weight:600;letter-spacing:.11em;font-size:4.4cqw}
 #brand small{font:500 2.46cqw/1.45 system-ui;letter-spacing:.23em;display:block;opacity:.88}
 #options{top:calc(max(4cqw,env(safe-area-inset-top)) + 13cqw);left:4.5cqw;font-size:3.1cqw}
 #options button{padding:0 3cqw;min-height:8cqw}#options svg{width:3.4cqw;height:3.4cqw}
 #hud #strip{left:6.88cqw;right:6.88cqw;height:16.67cqw;bottom:max(3.9cqw,env(safe-area-inset-bottom));justify-content:space-between;gap:0;border-radius:5.55cqw;touch-action:none;cursor:grab}
 #hud #strip[data-held],#hud #strip[data-held] button{cursor:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='32' viewBox='-2 -2 28 32'%3E%3Cpath d='M0 0L0 24L7 18L12 28L17 25L12 16L21 15Z' fill='black' stroke='white' stroke-width='1.4' stroke-linejoin='round'/%3E%3C/svg%3E") 2 2,grabbing!important}
 #hud #lenses{position:absolute;left:-6.88cqw;top:-2.78cqw;width:100cqw;height:22.222cqw;pointer-events:none}
 #hud #strip button{position:relative;background:none;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;flex:1;min-height:9.4cqw;height:100%;line-height:1;color:transparent;text-shadow:none;cursor:pointer}
 #hud #strip button:focus-visible{outline:1.5px solid white;border-radius:4cqw}
  #tools{bottom:calc(max(3.5cqw,env(safe-area-inset-bottom)) + 21.9cqw);right:4cqw}
 #tools button{padding:0 3cqw;min-height:10cqw;font-size:3cqw}
 #tools svg{width:4.3cqw;height:4.3cqw}
 #tools #snap{background:#fffe;color:#1e2c3b;border-radius:50%;min-width:12.5cqw;min-height:12.5cqw;box-shadow:0 0 0 2px #fff, inset 0 0 0 2px #1626389e}
 #tools #snap svg{width:5.8cqw;height:5.8cqw}
 #hud #joystick{position:absolute;left:4.2cqw;bottom:calc(max(3.5cqw,env(safe-area-inset-bottom)) + 21.9cqw);width:22cqw;height:22cqw;display:grid;place-items:center;background:#20354b46;box-shadow:inset 0 0 0 1px #fffa;border-radius:50%;touch-action:none;cursor:grab}
 #stick{height:10cqw;width:10cqw;background:#fffe;border-radius:100%;box-shadow:0 1px 8px #1129}
 #hint,#tip{position:absolute;text-align:center;left:50%;transform:translateX(-50%);color:#fff;background:#0b182ca6;backdrop-filter:blur(15px);padding:2cqw 4cqw;white-space:nowrap;border-radius:8cqw;font-size:3.2cqw}
 #hud #tip{top:64.2%;bottom:auto;pointer-events:none}
 #hud #hint{top:22%;opacity:0;transition:opacity .24s;pointer-events:none}#hud #hint.up{opacity:1}
 #hud #sheet{position:absolute;inset:0;background:#081324ad;backdrop-filter:blur(13px);-webkit-backdrop-filter:blur(13px);display:grid;place-content:center;padding:8cqw}
 #helpbox{font-size:3.5cqw;width:82cqw}
 #helpbox h2{font-size:6cqw;font-weight:500;margin:.4em 0 1.15em}
 #helpbox p{display:flex;justify-content:space-between;gap:2cqw;margin:0;padding:2.6cqw 0;border-top:1px solid #fff3}#helpbox b{font-weight:500}
 #helpbox small{display:block;margin:4cqw 0;color:#e2e9ef;font-size:3.1cqw}
 #helpbox section{display:flex;gap:2cqw;margin:4cqw 0}#helpbox section button{padding:0 3cqw;font-size:3.1cqw;flex:1}
 #hud #ok{width:100%;color:#0e2033;background:white;font-weight:500}
 #flash{position:absolute;inset:0;background:white;opacity:0;pointer-events:none!important}
 #exitfilm{right:4cqw;top:6cqw}
 #hud.vanish>*:not(#recover):not(#exitfilm),#hud.vanish::before{display:none!important}
 #hud #recover{position:absolute;bottom:6cqw;right:4cqw;opacity:.34}
 #hud:not(.vanish) #recover{display:none}
 #gl{cursor:grab}#gl:active{cursor:grabbing}
 @media(hover:hover){#hud button:hover:not([aria-pressed=true]){background:#162338cf;color:#fff}#hud #recover:hover{opacity:1}}
 </style>
 <div id="top"><div id="brand"><span id="albumTitle"></span><small>三维场景演绎</small></div>${btn('vol','vol','声音')}${btn('snow','snow','飘雪')}${btn('home','home','回到原位')}${btn('hide','hide','隐藏界面')}${btn('info','help','操作说明')}</div>
 <div id="options">${btn('start','start','看一遍',true)}${btn('fly','fly','模拟飞行',true)}</div>
 <div id="tip">${touch?'左下摇杆行走 · 滑动画面环顾':'WASD 行走　·　拖动画面环顾'}</div>
 <div id="hint" role="status"></div>
 <div id="joystick" aria-label="按住拖动方向摇杆"><div id="stick"></div></div>
 <div id="tools">${btn('seat','seat','蹲下',true)}${btn('snap','cam','保存照片')}</div>
 <div id="strip" role="group" aria-label="光景"><canvas id="lenses" width="1080" height="240" aria-hidden="true"></canvas>${WINTER.ids.map((id,i)=>'<button data-mode="'+id+'" aria-pressed="'+(i===0)+'">'+modeNames[id]+'</button>').join('')}</div>
 <div id="sheet" hidden><div id="helpbox"><h2>雪谷漫游</h2>
 <p>模拟飞越雪谷<b>F　/　飞行</b></p><p>前后左右移动<b>摇杆　/　W A S D</b></p><p>环顾和低头看脚印<b>拖动画面　/　方向键</b></p><p>加快脚步<b>摇杆推到底　/　Shift</b></p>
 <p>随时蹲下或起身<b>蹲下　/　C</b></p>
 <p>拍照　·　隐藏界面<b>P　·　H</b></p><p>切换光景　·　飘雪<b>1–${WINTER.ids.length}　·　N</b></p>
 <section>${btn('bgm','music','钢琴开启',true)}<button id="wobble">步伐起伏 · 自然</button></section>
 <small>山谷远景取自相册底图。村屋、雪坡和树木为程序生成的三维模型，飞行是虚拟镜头。飘雪、雾气和光影均含模拟效果，原图拍摄时间以素材记录为准。</small>
 <button id="ok">回到雪地</button></div></div>
 ${btn('recover','hide','恢复界面')}<div id="exitfilm" hidden>${btn('fsound','vol','声音')}${btn('exit','close','回到自由行走')}</div><div id="flash"></div>`;
 q('albumTitle').textContent=WINTER.title;
 home();
 if(renderMode)return;
 const strip=q('strip'),glassBar=q('lenses').getContext('2d');
 let sunIndex=mode,sunGrip=null,sunFloat=mode,sunDrag=false,sunBefore=now,staleBar=true,sunUpdated=0;
 window.resetSunStrip=()=>{
   if(sunGrip!==null&&strip.hasPointerCapture(sunGrip))strip.releasePointerCapture(sunGrip);
   sunIndex=sunFloat=0;sunGrip=null;sunDrag=false;window.liveSunDrag=null;
   delete strip.dataset.held;knob.style.left='0%';staleBar=true;
 };
 const n=WINTER.ids.length;
 q('gl').setAttribute('data-walk-scene','');q('home').setAttribute('data-walk-reset','');
 const track=document.createElement('span'),knob=document.createElement('span');
 track.setAttribute('data-walk-track','');knob.setAttribute('data-walk-knob','');
 track.style.cssText='pointer-events:none;position:absolute;left:'+50/n+'%;right:'+50/n+'%;height:24%;top:59.1%';
 knob.style.cssText='position:absolute;top:50%;left:0;width:5.7cqw;height:4cqw;transform:translate(-50%,-50%);pointer-events:none';
 track.appendChild(knob);strip.appendChild(track);
 window.walkState=()=>({progress:sunIndex/Math.max(1,n-1),stops:WINTER.ids.map(i=>modeNames[i]),view:{x:player.x,z:player.z,yaw:view.yaw,pitch:view.pitch,sitting:player.sit}});
 const adjust=(ev)=>{
  const b=strip.getBoundingClientRect();
  sunFloat=clamp((ev.clientX-b.left)/b.width*WINTER.ids.length-.5,0,WINTER.ids.length-1);
  window.liveSunDrag=sunFloat;const i=WINTER.ids[Math.round(sunFloat)];
  if(i!==mode)toMode(i);
  staleBar=true
 };
 strip.onpointerdown=ev=>{
   if(ev.button!==0||film||airSolo)return;
   wake();sunGrip=ev.pointerId;sunDrag=true;strip.dataset.held="true";
   strip.setPointerCapture(sunGrip);adjust(ev);
 };
 strip.onpointermove=ev=>{if(ev.pointerId===sunGrip){sunDrag=true;adjust(ev)}};
 strip.onlostpointercapture=strip.onpointercancel=()=>{sunGrip=null;window.liveSunDrag=null;delete strip.dataset.held;staleBar=true};
 strip.onpointerup=ev=>{if(ev.pointerId===sunGrip){adjust(ev);window.liveSunDrag=null;delete strip.dataset.held;sunGrip=null}};
 let pid=null,jo=null,at={}, keys={KeyF:'fly',KeyC:'seat',KeyP:'snap',KeyH:'hide',KeyN:'snow',KeyR:'home',KeyM:'vol',KeyV:'start'};
 ui.querySelectorAll('button').forEach(button=>button.onclick=()=>{
  wake();if(button.dataset.mode!==undefined){toMode(+button.dataset.mode);return}
  mainAction(button.id)
 });
 document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'){if(airSolo)flyEnd();else if(film)finishFilm();else if(!q('sheet').hidden)showHelp(false);else toggleHud(!hiddenHud);return}
  if(ev.metaKey||ev.ctrlKey||ev.altKey||!q('sheet').hidden||ev.repeat)return;wake();
  let c=ev.code;if(film||airSolo){if(c==='KeyM')mainAction('vol');else if(airSolo)flyEnd();else finishFilm();return}
  if(c.startsWith('Arrow'))ev.preventDefault();
  if(keys[c])mainAction(c==='KeyH'&&hiddenHud?'recover':keys[c]);else if(/^Digit[1-6]$/.test(c))toMode(WINTER.ids[+c.slice(-1)-1]);else controls[c]=true;
 });
 document.addEventListener('keyup',e=>controls[e.code]=false);
 const canvas=q('gl');
 canvas.onpointerdown=ev=>{wake();if(film||airSolo)return;pid=ev.pointerId;at.x=ev.clientX;at.y=ev.clientY;canvas.setPointerCapture(pid);};
 canvas.onpointermove=ev=>{if(pid!==ev.pointerId)return;let f=1.43/canvas.clientHeight;view.yaw-=(ev.clientX-at.x)*f;view.pitch-=(ev.clientY-at.y)*f;at.x=ev.clientX;at.y=ev.clientY};
 canvas.onlostpointercapture=()=>pid=null;
 canvas.onwheel=ev=>{ev.preventDefault();if(!film&&!airSolo)fovWanted=clamp(fovWanted+ev.deltaY*.045,32,76)};
 const stick=q('joystick');
 function dragStick(e){if(e.pointerId!==jo)return;let b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.42),z=(e.clientY-b.top-b.height/2)/(b.width*.42),r=hypot(x,z);
 joy.x=x/max(1,r);joy.y=z/max(1,r);controls.run=r>1.12;q('stick').style.transform='translate('+joy.x*63+'%,'+joy.y*63+'%)'}
 stick.onpointerdown=ev=>{wake();jo=ev.pointerId;stick.setPointerCapture(jo);dragStick(ev)};stick.onpointermove=dragStick;
 function release(){joy.x=joy.y=0;jo=null;q('stick').style.transform='';controls.run=false}
 stick.onlostpointercapture=release;
 window.addEventListener('blur',()=>{release();for(let k in controls)controls[k]=false});
 window.paintHUD=()=>{
  const set=(id,t)=>{
    const el=q(id);if(el.lastElementChild.textContent===t)return;
    el.lastElementChild.textContent=t;el.setAttribute('aria-label',t);el.title=t;
    if(id==='seat')el.firstElementChild.outerHTML=svg(player.sit?'stand':'seat');
  };
  set('seat',player.sit?'起身':'蹲下');
  if(!hiddenHud&&!film&&!airSolo){
   const dt=clamp(now-sunBefore,.001,.115);sunBefore=now;
   const target=sunGrip!==null&&sunDrag?sunFloat:WINTER.ids.indexOf(mode);
   sunIndex=sunGrip!==null&&sunDrag?sunFloat:damp(sunIndex,target,15.2,dt);
   if(abs(sunIndex-target)<.001)sunIndex=target;
   if(staleBar||sunIndex!==target||now-sunUpdated>.061||sunUpdated>now||strip.dataset.current!==String(target)){
    const base=strip.getBoundingClientRect(),app=q('app').getBoundingClientRect(),y=(base.top-app.top)*960/app.height;
    knob.style.left=(100*sunIndex/Math.max(1,n-1))+'%';
    glassBar.setTransform(1,0,0,1,0,0);glassBar.clearRect(0,0,1080,240);
    glassBar.setTransform(2,0,0,2,0,30-y*2);
    paintLiquidBar(glassBar,sunIndex,now,{y,source:q('gl'),grip:sunGrip!==null?1:0});
    staleBar=false;sunUpdated=now;strip.dataset.current=String(target)
   }
  }
  if(ui.dataset.mode!==String(mode)){ui.dataset.mode=mode;q('strip').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===WINTER.ids[i])))}
 }
}
