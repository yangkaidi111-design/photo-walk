// Two quiet, separate beats followed by a location lockup on the last view.
// Times are relative to the final frame, so the same card works on cut-downs.
(function (root) {
 'use strict';
 const crest='M-27 14L-8 -15L-3 -7L2 -17L26 14H14L2 -4L-2 3L6 14H-4L-11 5L-17 14ZM-13 0L-9 -7L-5 0L-9 -2Z';
 function paintSignature(k,t,duration,opts={}) {
   if(opts.ending && opts.ending!=='signature')return;
   const len=Math.min(5.7,duration*.72),q=(t-duration+len)*5.7/len;
   if(q<0||!(len>0))return;
   const f=(a,b)=>{let u=Math.min(1,Math.max(0,(q-a)/(b-a)));return u*u*(3-2*u)};
   const question=opts.question||'Is this real?',answer=opts.reveal||'I remember this light.';
   const mark=String(opts.wordmark||'MEMORIES').trim().toUpperCase();
   const serif='"Baskerville","Times New Roman",serif',sans='-apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif';
   k.save();k.setTransform(k.canvas.width/540,0,0,k.canvas.height/960,0,0);
   k.shadowColor='transparent';k.textBaseline='middle';k.textAlign='center';
   k.globalAlpha=f(0,.7);
   let shade=k.createLinearGradient(0,268,0,950);
   shade.addColorStop(0,'#03091a00');shade.addColorStop(.37,'#02091c78');shade.addColorStop(.65,'#050c1966');shade.addColorStop(1,'#05091608');
   k.fillStyle=shade;k.fillRect(0,268,540,692);
   function fit(s,weight,size,font,max,space=0){
     k.letterSpacing=space+'px';k.font=weight+' '+size+'px '+font;
     const ratio=Math.min(1,max/k.measureText(s).width);
     k.letterSpacing=space*ratio+'px';k.font=weight+' '+(size*ratio)+'px '+font;
     return k.measureText(s).width;
   }
   function line(s,size,phase,opacity){
     if(opacity<.001)return;
     k.save();k.globalAlpha=opacity;k.shadowBlur=k.canvas.width/92;k.shadowColor='#030913e9';k.shadowOffsetY=k.canvas.width/360;
     k.fillStyle='#fffdf6';fit(s,400,size,serif,454,.24);k.fillText(s,270,477+4*(1-phase),454);k.restore();
   }
   const first=f(.25,.78),second=f(2.24,2.83);
   line(question,42,first,first*(1-f(1.74,2.16)));
   line(answer,37,second,second);
   const arrive=f(2.90,3.54);
   if(arrive>0){
     k.save();k.globalAlpha=arrive;k.translate(0,4*(1-arrive));
     k.fillStyle='#fffeff';const span=fit(mark,560,35,sans,314,3.6);
     const left=(540-span-51)/2;
     k.save();k.translate(left+17,578);k.scale(.70,.70);k.fill(new Path2D(crest));k.restore();
     k.fillText(mark,left+51+span/2,579,314);
     k.globalAlpha=f(3.24,3.95)*.95;k.fillStyle='#f2f6ff';const credit=opts.software||'CODEX   +   THREE.JS';
     fit(credit,500,13,sans,416,2.83);k.fillText(credit,270,625,416);k.restore();
   }
   k.globalAlpha=f(5.05,5.673);k.fillStyle='#03050b';k.fillRect(0,0,540,960);k.restore();
 }
 root.paintSignature=paintSignature;
})(window);
