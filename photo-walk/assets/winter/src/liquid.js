// Draw in the 540 x 960 film space. The caller supplies the current, possibly
// fractional, selection. This also works on a clipped online HUD canvas.
const barX=i=>270+(i-(WINTER.ids.length-1)/2)*(466/WINTER.ids.length);
const paintLiquidBar=(()=>{
 const X=31,W=478,H=90,R=30,S=1.5,WW=717,HH=135;
 const colours=[[255,184,152],[203,229,255],[255,225,121],[255,177,221],[153,199,255],[102,247,199]];
 let cache;
 function prepare(){
   const canvas=(width,height)=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c;};
   const sw=810,sh=225;
   const view=canvas(sw,sh).getContext('2d',{willReadFrequently:true,alpha:false});
   const glass=canvas(WW,HH).getContext('2d',{alpha:false});
   const out=glass.createImageData(WW,HH);
   const field=new Int32Array(WW*HH*4);
   const light=new Float32Array(WW*HH*3);
   const pick=(x,y)=>4*(Math.min(sw-1,Math.max(0,Math.round(x)))+sw*Math.min(sh-1,Math.max(0,Math.round(y))));
   // Spherical edge normals on a rounded slab. The red and blue rays sample
   // slightly different parts of the scene at grazing incidence.
   for(let j=0;j<HH;j++)for(let i=0;i<WW;i++){
     const px=(i+.5)/S,py=(j+.5)/S,xx=px-W*.5,yy=py-H*.5;
     const ax=Math.abs(xx)-W*.5+R,ay=Math.abs(yy)-H*.5+R;
     let dx=Math.max(0,ax),dy=Math.max(0,ay),L=Math.hypot(dx,dy);
     let dist=Math.max(0,R-L-Math.min(0,Math.max(ax,ay)));
     if(L>0){dx/=L;dy/=L}else{dx=ax>ay?1:0;dy=1-dx}
     dx*=Math.sign(xx);dy*=Math.sign(yy);
     const rim=Math.max(0,1-dist/17),lip=Math.exp(-dist*.42);
     const bend=27*rim*rim*(1-.48*lip);
     const u=i+X*S-(dx*bend+.013*xx)*S,v=j+45-(dy*bend+.074*yy)*S;
     const dispersion=(1.45*rim*rim+.68*lip)*S;
     const a=(j*WW+i)*4;
     field[a]=pick(u-dx*dispersion,v-dy*dispersion);
     field[a+1]=pick(u,v)+1;field[a+2]=pick(u+dx*dispersion,v+dy*dispersion)+2;
     // Invert the outermost reflected strip. This creates the bright
     // waterline that rolls across the lower edge during a change of sky.
     field[a+3]=pick(i+X*S+dx*(14.-dist*.8),j+45+dy*(21.-dist*1.05));
     const b=(j*WW+i)*3;
     const glint=Math.pow(Math.max(0,-.55*dx-.837*dy),5)+.77*Math.pow(Math.max(0,.56*dx+.827*dy),7);
     light[b]=Math.min(.72,lip*.45+.16*rim);
     light[b+1]=.65-.092*(py/H)+rim*.16;
     light[b+2]=lip*(23+72*glint)+rim*rim*(8+10*glint)+Math.pow((py/H-.56)*1.73,4)*5;
   }
   return {view,glass,out,field,light,sw,sh};
 }
 function bendScene(src,y){
   if(!cache)cache=prepare();
   const {view,glass,out,field,light,sw,sh}=cache;
   if(!src||!src.width||!src.height)return null;
   const py=src.height/960;
   view.imageSmoothingQuality='low';
   view.drawImage(src,0,(y-30)*py,src.width,150*py,0,0,sw,sh);
   const input=view.getImageData(0,0,sw,sh).data;
   const dest=out.data;
   for(let i=0,b=0;i<dest.length;i+=4,b+=3){
     const mix=light[b],weight=1-mix,c=field[i+3];
     let r=input[field[i]]*weight+input[c]*mix,g=input[field[i+1]]*weight+input[c+1]*mix,bl=input[field[i+2]]*weight+input[c+2]*mix;
     const lum=.24*r+.65*g+.11*bl;
     const tint=light[b+1]*(1.005-.18*Math.min(1,lum/206));
     const glow=light[b+2];
     dest[i]=r*tint+6+glow;dest[i+1]=g*tint+11+glow;dest[i+2]=bl*tint+20+glow*1.08;dest[i+3]=255;
   }
   glass.putImageData(out,0,0);return glass.canvas;
 }
 return function paintLiquidBar(k,active,t,options={}){
   const base=options.y??80,src=options.source||document.getElementById('gl');
   const count=WINTER.ids.length,first=barX(0),length=barX(count-1)-first;
   const a=Math.min(count-1,Math.max(0,active)),lo=Math.floor(a),frac=a-lo;
   const col=colours[WINTER.ids[lo]].map((v,i)=>Math.round(v+(colours[WINTER.ids[Math.min(lo+1,count-1)]][i]-v)*frac));
   const rgba=(c,v)=>'rgba('+c.join(',')+','+v+')',tone=v=>rgba(col,v);
   const frost=bendScene(src,base);
   k.save();k.translate(0,base);k.lineCap=k.lineJoin='round';
   const grad=(x,y,x2,y2,stops)=>{
     const g=k.createLinearGradient(x,y,x2,y2);
     for(let [u,c] of stops)g.addColorStop(u,c);return g;
   };
   const rect=(x,y,w,h,r,f,s,l=1)=>{k.beginPath();k.roundRect(x,y,w,h,r);if(f){k.fillStyle=f;k.fill()}if(s){k.strokeStyle=s;k.lineWidth=l;k.stroke()}};
   const dot=(x,y,r,f,s,w=1)=>{k.beginPath();k.arc(x,y,r,0,Math.PI*2);if(f){k.fillStyle=f;k.fill()}if(s){k.lineWidth=w;k.strokeStyle=s;k.stroke()}};
   const segment=(x1,y1,x2,y2,color,width)=>{k.beginPath();k.moveTo(x1,y1);k.lineTo(x2,y2);k.strokeStyle=color;k.lineWidth=width;k.stroke()};
   const shadow=(blur,offset,color)=>{k.shadowBlur=blur*2;k.shadowOffsetY=offset*2;k.shadowColor=color;};
   const shine=grad(X,0,X+W,H,[[0,'#ffffffef'],[.115,'#ffffff6f'],[.29,'#d3efff24'],[.55,'#f2f9ff82'],[.72,'#fff2'],[.92,'#f6fcffc8'],[1,'#fff8']]);
   // A soft caustic shadow and a double rim distinguish the transparent
   // body of the control from the cold sky, without a fixed opaque panel.
   k.save();shadow(12,6,'#06152955');rect(X+.5,.9,W-1,H-1,R,'#0a1a3544','#08142a3d',1);k.restore();
   k.save();rect(X,0,W,H,R);k.clip();
   if(frost)k.drawImage(frost,X,0,W,H);else rect(X,0,W,H,R,'#17203596');
   rect(X,0,W,H,R,grad(0,0,0,H,[[0,'#faffff1c'],[.12,'#eff8ff08'],[.39,'#080d2212'],[.72,'#0811280b'],[1,'#c8e6ff22']]));
   const cx=barX(a),cy=64;
   let sh=k.createRadialGradient(cx,cy,0,cx,cy,67);
   sh.addColorStop(0,tone(.19));sh.addColorStop(.6,tone(.047));sh.addColorStop(1,tone(0));rect(X,0,W,H,R,sh);
   k.restore();
   rect(X+.45,.45,W-.9,H-.9,R,null,shine,.95);
   rect(X+1.83,1.74,W-3.66,H-3.48,R-1.42,null,grad(X,0,X+W,H,[[0,'#d1f7ffc5'],[.12,'#e5faff08'],[.78,'#fffffe03'],[1,'#eaffff91']]),.61);
   const modeList=WINTER.labels;
   function symbol(i,x,y,c){
     if(i===1){
       for(let j=-1;j<=1;j++)segment(x-(j===0?7.7:5.3),y+j*3.9,x+(j===0?7.1:5.6),y+j*3.9,c,1.7);
     }else if(i===4){
       k.save();k.translate(x,y);k.scale(.73,.73);k.fillStyle=c;k.fill(new Path2D('M4 -10A10.3 10.3 0 1 0 10 5Q-4 4 4 -10Z'));k.restore();
     }else if(i===5){
       for(let j=0;j<5;j++){const off=1.6*Math.cos(1.29*j+.72*t);segment(x-6.5+j*3.25,y-5.2+off,x-6.5+j*3.25,y+5.2+1.75*off,c,1.84);}
     }else{
       dot(x,y,4.2,c);
       for(let j=0;j<8;j++){
         const r=j*Math.PI*.25,dx=Math.cos(r),dy=Math.sin(r);
         segment(x+6.48*dx,y+6.48*dy,x+8.2*dx,y+8.2*dy,c,1.38);
       }
     }
   }
   k.save();
   shadow(1.85,1,'#06102c9d');
   for(let j=0;j<count;j++){
     const i=WINTER.ids[j],focus=Math.max(0,1-Math.abs(j-a)),mid=barX(j);
     symbol(i,mid-20,30,rgba(colours[i].map(v=>Math.round((v-232)*focus+232)),.79+.21*focus));
     k.fillStyle='rgba(255,255,255,'+(.82+.18*focus)+')';
     k.textAlign='center';k.textBaseline='middle';
     k.font=(focus>.51?'650 ':'470 ')+'17px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
     k.fillText(modeList[i],mid+10,30.7);
   }
   k.restore();
   // Etched transport track with available stops under the refractive thumb.
   rect(first-1.5,cy-1.94,length+3,4.25,2.12,'#08132950','#ffffff3f',.5);
   rect(first,cy-1.41,length,2.82,1.41,'#ffffff61');
   if(a>.001)rect(first,cy-1.46,cx-first,2.92,1.46,'#fffffff7');
   for(let i=0;i<count;i++)if(Math.abs(a-i)>.15)dot(barX(i),cy,2.96,'#fbfdffee','#ffffff6a',.58);
   const strain=Math.sin(Math.PI*frac),grip=options.grip||0,rx=17.65+3.8*strain+2.85*grip,ry=11.42-.8*strain+2.1*grip;
   k.save();shadow(3.15,1.95,'#02122694');
   rect(cx-rx,cy-ry,rx*2,ry*2,ry,'#1227478c','#e4f3ff95',.86);k.restore();
   k.save();rect(cx-rx,cy-ry,rx*2,ry*2,ry);k.clip();
   if(frost)k.drawImage(frost,(cx-X-rx*.55)*S,(cy-ry*.56)*S,rx*1.10*S,ry*1.12*S,cx-rx,cy-ry,rx*2,ry*2);
   rect(cx-rx,cy-ry,rx*2,ry*2,ry,grad(cx,cy-ry,cx,cy+ry,[[0,'#ffffffca'],[.2,'#e8f5ff6e'],[.42,tone(.31)],[.73,tone(.55)],[1,'#ffffffe4']]));
   // Track passing through the curved, transparent lens.
   segment(cx-rx+1,cy-.38,cx+rx-1,cy-.38,'#ffffff63',4.4);
   k.restore();
   const ring=grad(cx-rx,cy-ry,cx+rx,cy+ry,[[0,'#ffffff'],[.22,'#ffffffee'],[.56,'#f4faff80'],[.94,'#fffffffc'],[1,'#e9f6ff8a']]);
   rect(cx-rx+.42,cy-ry+.42,rx*2-.84,ry*2-.84,ry-.42,null,ring,1.11);
   const gleam=grad(cx-rx+5,0,cx+rx-4,0,[[0,'#ffffff32'],[.25,'#fff'],[.76,'#ffffff37'],[1,'#ffffff00']]);
   segment(cx-rx+7,cy-ry+2.15,cx+rx-6,cy-ry+2.15,gleam,.9);
   k.save();shadow(2.2,.5,'#17325259');dot(cx,cy,6.48,'#ffffffea');k.restore();
   dot(cx,cy,4.36,tone(.97));dot(cx-1.4,cy-1.63,1.05,'#ffffffab');
   k.restore();
 };
})();
window.paintLiquidBar=paintLiquidBar;

// A single locked grip across all holds. The film, lens and lighting use the
// same fractional stop index. Times denote arrival, not the start of a click.
window.dragProgress=function(t,arrivals,durations=1.0){
 return arrivals.reduce((sum,stop,i)=>{
   const d=Array.isArray(durations)?durations[i]:durations;
   const u=Math.min(1,Math.max(0,1+(t-stop)/d));
   const v=u+.19*u*(1-u);
   return sum+v*v*(3-2*v);
 },0);
};
window.paintHeldCursor=function(k,t,a,{y=144,press,release}){
 const ease=(l,r,value=t)=>{const u=Math.max(0,Math.min(1,(value-l)/(r-l)));return u*u*(3-2*u)};
 const arrive=ease(press-.79,press-.09),depart=ease(release+.094,release+.78);
 if(arrive<=0||depart>=1)return;
 const down=t>=press&&t<release;
 const x=barX(a),contact=ease(press-.04,press+.095)*(1-ease(release-.04,release+.12));
 const bend=Math.sin(arrive*Math.PI),out=Math.sin(depart*Math.PI);
 k.save();
 k.globalAlpha*=ease(0,.51,arrive)*(1-ease(.47,1,depart));
 k.translate(x+88*(1-arrive)+51*depart-9*bend+9*out,y+103*(1-arrive)+77*depart+14*bend-6*out);
 const zoom=1.10-.095*contact;
 k.scale(zoom,zoom);
 k.lineJoin='round';k.lineWidth=1.28;
 const arrow=new Path2D('M0 0 L.45 24.2 L6.95 18.2 L12.15 28.3 L17.12 25.83 L11.98 15.9 L21.05 15.45 Z');
 k.shadowColor='rgba(1,10,20,.50)';k.shadowOffsetY=k.canvas.width/290;k.shadowBlur=k.canvas.width/140;
 k.fillStyle=down?'#05070b':'#ffffff';k.strokeStyle=down?'#ffffff':'#111a27';
 k.fill(arrow);k.shadowColor='transparent';k.stroke(arrow);k.restore();
};
