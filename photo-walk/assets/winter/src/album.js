// All values in this file are in half-resolution film coordinates (540 × 960).
// The album and editing controls are drawn locally and never submit a request.
const {albumSetup,paintOpening,paintWalk}=(()=>{
 let roll=[],desk;
 const white='#fff',ink='#17181c',muted='#737579';
 const promptLetters=typeof Intl.Segmenter==='function'
    ?Array.from(new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(WINTER.prompt),x=>x.segment)
    :Array.from(WINTER.prompt);
 const marks=[1.78,1.834,1.91,1.987,2.08,2.155,2.224,2.311,2.389];
 const typing=promptLetters.map((_,i)=>{
   const span=i*8/Math.max(1,promptLetters.length-1),j=Math.floor(span);
   return marks[j]+(span-j)*(marks[Math.min(j+1,8)]-marks[j]);
 });
 function prep({pan,entry,extras}){
   // One thumbnail per supplied viewpoint. The aligned lighting plates
   // belong to the landscape shader, never to this camera roll.
   roll=[...extras,entry].map(im=>{
     const phone=im.height/im.width>2.04;
     return {im,w:im.width,h:phone?im.height*.6115:im.height,x:0,y:phone?im.height*.1941:0};
   });
   desk=document.createElement('canvas');desk.width=150;desk.height=267;
   const d=desk.getContext('2d');d.filter='blur(14px)';d.drawImage(pan,-172,-30,490,327);d.filter='none';
   let g=d.createLinearGradient(0,0,0,267);
   g.addColorStop(0,'#172f61ea');g.addColorStop(.21,'#5269a6bd');g.addColorStop(.68,'#1e253458');g.addColorStop(1,'#181a21b0');
   d.fillStyle=g;d.fillRect(0,0,150,267);
 }
 function tools(k,t){
  k.scale(2,2);k.lineCap=k.lineJoin='round';
  const m=(a,b)=>sm(a,b,t),pulse=(a,b,c=.18)=>m(a,a+c)*(1-m(b-c,b));
  function fade(a,f){if(a<=.001)return;k.save();k.globalAlpha*=sat(a);f();k.restore()}
  function rect(x,y,w,h,r,c,s,l=1){k.beginPath();k.roundRect(x,y,w,h,r);if(c){k.fillStyle=c;k.fill()}if(s){k.strokeStyle=s;k.lineWidth=l;k.stroke()}}
  function dot(x,y,r,c,s,l=1){k.beginPath();k.arc(x,y,r,0,Math.PI*2);if(c){k.fillStyle=c;k.fill()}if(s){k.strokeStyle=s;k.lineWidth=l;k.stroke()}}
  function txt(a,x,y,px=17,w=400,c=ink,align='center',font='-apple-system, BlinkMacSystemFont, "Helvetica Neue", "PingFang SC", "Microsoft Yahei", sans-serif'){
   k.font=w+' '+px+'px '+font;k.textAlign=align;k.textBaseline='middle';k.fillStyle=c;k.fillText(a,x,y,align==='center'?Math.min(465,2*x-8,1072-2*x):540-x-8);return k.measureText(a).width
  }
  function line(v,c=ink,w=1.5,f=null){
   let p=typeof v==='string'?new Path2D(v):v;
   if(f){k.fillStyle=f;k.fill(p)}if(c){k.lineWidth=w;k.strokeStyle=c;k.stroke(p)}
  }
  function path(x,y,sc,d,c=ink,w=1.7,f=null){
    k.save();k.translate(x,y);k.scale(sc,sc);line(d,c,w,f);k.restore()
  }
  function shade(r,y,a=.24){k.shadowColor='rgba(0,0,0,'+a+')';k.shadowBlur=r*2;k.shadowOffsetY=y*2;}
  function photo(obj,x,y,w,h,r=0,vertical=.48){
   const {im,w:sw,h:sh,x:sx,y:sy}=obj,s=min(sw/w,sh/h),a=s*w,b=s*h;
   k.save();k.beginPath();k.roundRect(x,y,w,h,r);k.clip();
   k.drawImage(im,sx+(sw-a)/2,sy+(sh-b)*vertical,a,b,x,y,w,h);k.restore()
  }
  function cursor(x,y,s=1,plus=false,push=0){
   k.save();k.translate(x,y);k.scale(s*(1-push*.15),s*(1-push*.15));
   shade(2,1,.32);
   line('M0 0 L.7 25.4 L6.9 19.9 L11.3 30.1 L16.4 27.8 L11.9 17.9 L20.7 17.2 Z','#fff',1.55,'#0b0c0e');
   if(plus){dot(19,23,9.6,'#28c554','#ffffffcc',1.1);line('M19 18.5v9M14.5 23h9','#fff',2)}
   k.restore()
  }
  function album(locked=false){
   const last=roll.length-1;
   let browse=locked?last:0;
   if(!locked)for(let i=0;i<last;i++)browse+=m(.052+.55*i/last,.052+.55*(i+1)/last);
   const thumbX=index=>270+78*(index-last/2);
   const active=thumbX(browse);
   rect(0,0,540,960,0,'#070709');
   dot(38,92,30,'#1d1d20','#fff1');dot(502,92,30,'#1d1d20','#fff1');
   path(38,92,1.12,'M4 -10L-5 0 4 10',white,2.8);
   for(let x of [491,502,513])dot(x,92,2.6,white);
   k.font='600 25px "PingFang SC",system-ui,sans-serif';
   const headingWidth=Math.min(306,k.measureText(WINTER.title).width);
   path(255-headingWidth/2,78,.91,'M0 12 Q-9 1 -9 -2 A9 9 0 1 1 9 -2 Q9 1 0 12M3 -2 A3 3 0 1 0 -3 -2 A3 3 0 1 0 3 -2',white,1.8);
   k.fillStyle=white;k.textAlign='center';k.textBaseline='middle';k.fillText(WINTER.title,285,80,306);
   k.font='400 18px "PingFang SC",system-ui,sans-serif';k.fillStyle='#cdcdd0';k.fillText(WINTER.subtitle,270,111,344);
   for(let i=0;i<=last;i++){
     const dx=(i-browse)*546;
     if(abs(dx)<542&&(locked||i!==last||t<.81))photo(roll[i],dx,166,540,518,0,.44);
   }
   for(let i=0;i<roll.length;i++){
     const d=i-browse,a=1-sm(.01,.89,abs(d)),w=58+24*a,h=53+12*a,cx=thumbX(i);
     fade(.72+.28*a,()=>photo(roll[i],cx-w/2,760-h/2,w,h,4+3*a));
   }
   const hit=locked?0:m(.5,.607)*(1-m(.607,.75));
   rect(active-43-hit*2,725.5-hit*2,86+4*hit,69+4*hit,8,null,'#fff',2.3);
   for(let x of [56,484])dot(x,865,33,'#1c1c1f','#ffffff13',.8);
   rect(134,832,272,66,33,'#1c1c1f','#ffffff13',.8);
   path(56,865,1.34,'M-5 -5H-10V12H10V-5H5 M0 4V-14 M-5 -9L0 -14L5 -9',white,1.75);
   path(185,865,1.23,'M0 13C-3 10 -14 4 -14 -4C-14 -13 -4 -15 0 -8C4 -15 14 -13 14 -4C14 4 3 10 0 13Z',white,1.9);
   dot(270,865,15.5,null,white,2.4);dot(270,858,1.95,white);line('M268 864H270V873M267 873H273',white,2.4);
   for(let i=0;i<3;i++){let y=854+i*10.5;line('M339 '+y+'h32',white,2.1);dot([359,347,362][i],y,3.8,'#1c1c1f',white,1.9)}
   path(484,865,1.24,'M-11 -9H11 M-9 -8L-8 10Q-8 13 -5 13H5Q8 13 8 10L9 -8 M-4 -9V-13H4V-9M-3 -4V8M3 -4V8',white,1.75);
   rect(178,937,184,6,3,'#ffffffeb');
   return active;
  }
  return {m,pulse,fade,rect,dot,txt,line,path,shade,photo,cursor,album}
 }
 const bolt='M0 -10L-8 .5Q-9 3 -6 3H-1L-2 9Q-2 12 1 9L9 -2Q10 -4 7 -4H2L3 -9Q3 -12 0 -10Z';
 // This mock control is drawn into the film only. It has no model or
 // account connection and cannot change real settings.
 const inf='M0 0C-3 -4 -5 -5 -7 -5C-14 -5 -14 5 -7 5C-2 5 2 -5 7 -5C14 -5 14 5 7 5C4 5 2 3 0 0';
 function paintOpening(k,t){
   const {m,pulse,fade,rect,dot,txt,line,path,shade,photo,cursor,album}=tools(k,t);
   const selected=roll[roll.length-1],lift=m(.81,1.095),drop=m(1.045,1.615),enter=m(.88,1.27),zoom=m(1.81,2.74)*(1-m(3.48,3.76)),open=m(2.54,2.71)*(1-m(3.515,3.663)),fill=m(2.80,3.42),send=m(3.715,3.8),dive=m(3.838,4.205);
   let size=1+.288*zoom,px=270,py=562;
   const ax=x=>px+(x-px)*size,ay=y=>py+(y-py)*size;
   const current=t<1.26?album():0;
   if(t<.81){
     let a=m(.57,.817);
     cursor((current+12)*(1-a)+402*a+14*sin(a*PI),752-232*a,1.25,false,pulse(.55,.709,.052));return
   }
   if(t>=4.205){photo(selected,0,0,540,960,0);return}
   fade(m(.828,1.15),()=>k.drawImage(desk,0,0,540,960));
   const carried=t<1.595, extreme=fill>.923,ultra=fill>.52,level=extreme?'持续':ultra?'Ultra':fill>.175?'Max':'极高';
   const violet=extreme?'#4a227d':ultra?'#5d22c1':'#184d94';
   const startX=49,startY=365,pw=204,ph=158;
   function card(){
     const slide=176*(1-enter);
     k.save();k.translate(px+36*(1-enter),py+slide);k.scale(size*(.89+.11*enter),size*(.89+.11*enter));k.translate(-px,-py);
     k.save();shade(42,17,.26);rect(-7,187,554,566,22,'#fdfdfd');k.restore();
     k.save();rect(-7,187,554,566,22,'#fdfdfd');k.clip();
     const title=k.createLinearGradient(0,187,0,246);title.addColorStop(0,'#fdfdfe');title.addColorStop(1,'#f6f6f8');
     rect(-7,187,554,56,0,title);rect(-7,243,554,.7,0,'#dfdfe3');
     ['#ff5a56','#ffbd30','#26c841'].forEach((c,i)=>dot(23+26*i,215,8,c,'#0000000d'));
     rect(103,207,17,16,3,null,'#6d6d71',1.6);line('M109 208v14 M154 209l-5 6 5 6','#6b6c70',1.7);line('M181 209l5 6-5 6','#c6c6ca',1.7);
     txt('Codex',257,216,25,650,'#22242a');line('M306 213l5 5 5-5','#7c7d80',1.6);
     path(428,215,.81,'M-5 -4H-10V10H10V-4H5 M0 3V-12M-5 -7L0 -12L5 -7',ink,1.8);
     path(471,215,1,'M0 -6h8M-9 0H1M-2 6H8',ink,1.5);dot(465,209,2.8,null,ink,1.4);dot(477,215,2.8,null,ink,1.4);
     rect(503,207,17,16,3,null,ink,1.65);line('M514 208v14',ink,1.4);
     // Workspace icon, drawn in three layers.
     k.save();k.translate(56,295);k.rotate(-.09);shade(5,3,.19);
     let logo=k.createLinearGradient(0,-18,0,17);logo.addColorStop(0,'#bfafff');logo.addColorStop(.42,'#7189ff');logo.addColorStop(.8,'#4456e7');logo.addColorStop(1,'#3627b3');
     rect(-15,-19,29,36,11,logo);k.shadowBlur=0;k.shadowOffsetY=0;rect(-19,-12,38,27,10,logo);line('M-9 -4l4 5-4 5M0 5h8',white,2.6);k.restore();
     k.font='650 29px "PingFang SC",system-ui,sans-serif';k.fillStyle=ink;k.textAlign='left';
     const width=min(228,k.measureText(WINTER.title).width);
     k.fillText(WINTER.title,91,296,228);
     path(105+width,293,1,'M0 0l5 5 5-5',muted,1.8);
     rect(368,281,99,30,15,'#f0f2f5');txt('动画示意',417.5,297,16,500,'#626975');
     const focus=m(1.16,1.37)*(1-m(1.60,1.78));
     let oy=350+51*(1-m(1.10,1.55));
     k.save();shade(7,2,.048);rect(26,oy,488,643-oy,29,white);k.restore();
     rect(26,oy,488,643-oy,29,focus>.05?'#f4f8ff':'#fff',focus>.05?'#6396d9':'#e1e2e5',1.3+focus*.85);
     if(!carried&&t<3.838)photo(selected,startX,startY,pw,ph,13,.44);
     if(!carried&&t<3.83){dot(233,384,10,'#0e1119ad');line('M229.5 380.5l7 7m0-7-7 7','#fff',1.5)}
     const count=typing.filter(v=>v<=t).length;
     if(!count)txt('和 Codex 一起工作',50,551,20,400,'#a1a3a7','left');
     else {
       const text=promptLetters.slice(0,count).join(''),x=49+19*zoom;
       k.save();k.font='450 24.5px "PingFang SC",system-ui,sans-serif';
       k.textAlign='left';k.fillStyle='#101114';
       const scale=min(1,393/max(1,k.measureText(WINTER.prompt).width));
       const ww=k.measureText(text).width*scale;
       k.fillText(text,x,550,Math.max(1,ww));k.restore();
       fade(1-m(2.47,2.6),()=>rect(x+2+ww,534,1.85,29,1,'#2267c6'))
     }
     line('M43 610h16M51 602v16',ink,2.15);txt('三维场景',80,611,17,400,'#727476','left');
     fade(m(2.44,2.54)*(1-m(3.55,3.68)),()=>rect(199,593,210,34,18,'#efeff2'));
     path(218,610,.88,bolt,null,0,ink);
     const mw=txt('GPT-6.3 Astra',235,611,17.3,500,ink,'left');
     txt(level,241+mw,611,17.1,500,ultra?violet:'#464749','left');
     rect(428,600,8,13,4,null,ink,1.65);line('M424 609a8 8 0 0 0 16 0M432 617v4',ink,1.65);
     const press=pulse(3.66,3.812,.056);
     dot(481,610,19-2*press,!count?'#e7e8eb':send>.2?'#1a1b1f':'#235bbe');
     if(send>.2)rect(474,603,14,14,3,white);else line('M481 618v-16m-7 7 7-7 7 7',white,2.35);
     path(48,681,1,'M-10 -7H-2L1 -4H10V8H-10Z','#616367',1.52);
     txt('本地',67,682,16.3,400,'#57585c','left');line('M110 679l4 4 4-4','#74767b',1.4);
     line('M405 676v11m0-2q0-3 4-4l2-.5q5-1 5-5','#626368',1.5);
     for(let [x,y] of [[405,674],[405,688],[416,674]])dot(x,y,2.15,white,'#626368',1.5);
     txt('预览',429,682,16.3,400,'#57585c','left');line('M480 679l4 4 4-4','#74767b',1.4);
     k.restore();
     fade(open,()=>{
       let d=18*(1-open);
       k.save();k.translate(274,575+d);k.scale(.93+.07*open,.93+.07*open);k.translate(-274,-575);
       k.save();shade(15,5,.14);rect(82,422,376,147,24,'#fff');k.restore();
       rect(82,422,376,147,24,'#fefefe','#d9dadd',.92);
       let x=307+108*fill;
       path(108,452,.96,bolt,null,0,'#1164bc');txt(level,270,454,20.5,600,violet);
       txt('GPT-6.3 Astra',266,481,17,400,'#5f5f62');line('M331 477l4 4-4 4','#797a7c',1.2);
       line('M419 451a8.5 8.5 0 1 1 1 6m-1-6v-6m0 6h6','#7c7c80',1.55);
       rect(101,514,282,35,18,'#e8e8ec','#d9d9df',.75);
       for(let n=0;n<6;n++)dot(119+49*n,531.5,3,'#b7b7c0');
       let track=k.createLinearGradient(101,0,x,0);
       const ramp=(a,b,t)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')+')';
       let v=sm(.19,.76,fill),u=sm(.70,.99,fill);
       track.addColorStop(0,ramp([15,141,255],[97,67,145],v));
       track.addColorStop(.55,ramp([6,124,255],[99,45,153],v));
       track.addColorStop(1,ramp([9+100*v,123-92*v,251-33*v],[64,25,105],u));
       rect(101,514,x-101+8,35,18,track);
       for(let i=0;i<29;i++){
        let sx=107+(i*92.618+t*(7+(i%4)*6))%307;
        if(sx>x-5)continue;
        let sy=532+((i*13.77)%25-12)+2.1*sin(t*7+i);
        dot(sx,sy,.75+(i%5)*.27,'rgba(255,255,255,'+(.25+.21*sin(i+t*7)+fill*.37)+')')
       }
       let b=m(3.23,3.39);
       if(x<403){dot(415,531.5,20,white,'#dcdee2',.95);path(415,531.5,.89,inf,'#77797e',1.8)}
       k.save();shade(3,1,.17);dot(x,531.5,19.6,white,'#dedee4',.6);k.restore();
       fade(b,()=>path(x,531.5,.93,inf,'#4c247e',2.4));
       k.restore()
     });
     k.restore()
   }
   if(t<4.20)fade(enter,card);
   if(carried){
     let a=m(.81,1.375),w=540-284*a-52*drop,h=518-320*a-40*drop;
     let x=270+83*lift-202*drop,y=425-86*lift+105*drop+18*m(1.475,1.59)*(1-drop);
     let angle=-.085*sin(PI*m(.81,1.595));
     k.save();k.translate(x,y);k.rotate(angle);
     if(lift>.01){k.save();shade(19*lift,12*lift,.35);rect(-w/2,-h/2,w,h,14*lift,'#050915c0');k.restore()}
     photo(selected,-w/2,-h/2,w,h,lift*14,.44);
     if(lift>.03)rect(-w/2,-h/2,w,h,lift*14,null,'#ffffff8a',1.25);
     k.restore();
     cursor(x+w*.244,y+h*.184,1.25,enter>.45);return
   }
   let a=m(1.594,1.877),b=m(2.14,2.558),c=m(2.634,2.825),d=m(3.45,3.724);
   let x=201+91*a+3*b+12*c+108*fill+66*d,y=473+74*a+63*b-78*c+78*d;
   x+=18*sin(a*PI)-14*sin(b*PI);y-=24*sin(a*PI)+10*sin(d*PI);
   fade(1-m(3.78,3.894),()=>cursor(ax(x),ay(y),1.02*size,false,max(pulse(2.51,2.63,.044),pulse(2.79,3.44,.06),pulse(3.69,3.8,.04))));
   if(t>=3.838){
     let width=pw+(540-pw)*m(3.838,4.082),height=ph+(960-ph)*dive;
     let cx=151+119*m(3.838,4.12),cy=444+36*dive;
     photo(selected,cx-width/2,cy-height/2,width,height,13*(1-dive),.44)
   }
 }
 function paintWalk(k,t){
  const {m,pulse,fade,rect,dot,txt,line,path,shade,photo,cursor,album}=tools(k,t);
  const key=(letter,x,y,down)=>{const s=down?33:34;rect(x-s/2,y-s/2,s,s,7,down?'#fffffff2':'#0f101587','#ffffff70',.95);txt(letter,x,y+1,17,550,down?'#121418':white)};
  const w=pulse(5.21,11.74,.24)+pulse(12.62,16.39,.24)+pulse(22.52,25.01,.21);
  fade(w,()=>{
    key('W',76,649,t>12.7&&t<16.12);key('A',35,690,(t>9.94&&t<10.79)||(t>14.1&&t<14.83));key('S',76,690,t<9.47||(t>9.7&&t<12.29)||t>22.72);key('D',117,690,t>23.21&&t<24.28)
  });
  function hint(a,s,label,y=526){
    fade(a,()=>{let x=270,ww=48+label.length*19;rect(x-ww/2,y-17,ww,34,14,'#0f13199c','#ffffff51',.55);rect(x-ww/2+7,y-11,22,22,5,'#ffffffeb');txt(s,x-ww/2+18,y+.5,14,600,'#111319');txt(label,x+13,y+.5,15,500,white);dot(x,y+30,1.7,white)})
  }
  hint(pulse(12.98,14.32),'N','飘雪');hint(pulse(15.52,16.73),'C','蹲下');hint(pulse(18.62,19.45),'C','起身');hint(pulse(21.06,21.82),'P','拍照');
  for(let snap of (WINTER.ending==="album"?[21.8,38.08]:[21.8]))fade((t>=snap?1:0)*(1-m(snap,snap+.21)),()=>rect(0,0,540,960,0,'#fffffff0'));
  fade(pulse(24.13,36.28,.29),()=>{
    const active=window.dragProgress(t,modeCuts,.91);
    const grip=m(24.92,25.08)*(1-m(35.18,35.35));
    paintLiquidBar(k,active,t,{grip});
    window.paintHeldCursor(k,t,active,{press:24.96,release:35.18});
  });
  // The walk clock is eight seconds behind the film clock here.
  if(WINTER.ending!=='album'){
    if(t>=36.3)window.paintSignature(k,t+8,50,WINTER);
    return
  }
  if(t>=37&&t<40.60){
    const title=m(37,37.24)*(1-m(40.37,40.60));
    fade(title,()=>{
      const veil=k.createLinearGradient(0,297,0,850);
      veil.addColorStop(0,'#04081000');veil.addColorStop(.42,'#040913a1');veil.addColorStop(.64,'#0409157a');veil.addColorStop(1,'#04091500');
      rect(0,297,540,553,0,veil);
      const serif='"Songti SC","Noto Serif CJK SC","STSong","Baskerville","Times New Roman",serif';
      function reveal(text,a,size){
        fade(a,()=>{
          shade(6,1,.7);k.letterSpacing='1.3px';
          txt(text,270,477+7*(1-a),size,500,white,'center',serif);
        });
      }
      reveal(WINTER.question,1-m(37.92,38.072),40);
      reveal(WINTER.reveal,m(38.18,38.48),35);
      fade(m(37.22,37.56),()=>{
        shade(4,1,.55);
        line('M251 557L262 542L267 549L274 538L289 557M259 548L262 550L264 548M271 543L276 546L278 544','#fff',1.55);
        k.letterSpacing='3px';
        txt(WINTER.displayPlace,270,592,28,600,white);
        k.letterSpacing='1.6px';
        txt(WINTER.credit,270,633,15.5,450,'#fbfcffed');
      });
    });
  }
  if(t>=40.60){
    // Collapse the live view into the exact source rectangle used at 0.8s.
    // The selected thumbnail and the large image both reference entry.
    album(true);
    if(t<41){
      const z=m(40.60,41),y=166*z,h=960-442*z;
      const live=q('gl');
      photo({im:live,w:live.width,h:live.height,x:0,y:0},0,y,540,h,0,.44);
      fade(m(40.635,40.963),()=>photo(roll[roll.length-1],0,y,540,h,0,.44));
    }
  }
 }
 return {albumSetup:prep,paintOpening,paintWalk}
})();
