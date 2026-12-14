// The short construction pass follows the opening camera. Build the ridge
// contours and village linework once, then reveal a depth-aware aerial pass.
const paintScan=(()=>{
  let sheet, layer, last=-1;
  const begin=4.20, end=5.55, w=1080, h=1920;
  const clip=v=>Math.max(0,Math.min(1,v)), smooth=v=>(v=clip(v),v*v*(3-2*v));
  function surface(){
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const src=typeof q==='function'?q('gl'):document.getElementById('gl');
    if(!src||!(src.naturalWidth||src.width))return null;
    ctx.drawImage(src,0,0,w,h);
    const img=ctx.getImageData(0,0,w,h),p=img.data;
    const light=new Float32Array(w*h),edges=new Float32Array(w*h);
    for(let j=0,i=0;j<light.length;j++,i+=4)light[j]=p[i]*.30+p[i+1]*.57+p[i+2]*.13;
    // Separate the warm sky from the blue snow. The crest is derived from
    // this exact view, including the thin birches along the ridge.
    const crest=new Float32Array(w);
    for(let x=0;x<w;x++){
      let y=300;
      for(;y<545;y++){const i=(y*w+x)*4;if(p[i]-p[i+2]<13)break}
      crest[x]=y;
    }
    // Two-pixel derivatives with non-maximum suppression later on. This
    // keeps roof edges and snow-laden twigs finer than the ground mesh.
    for(let i=300*w;i<w*(h-2);i++){
      const a=light[i+2]-light[i-2],b=light[i+2*w]-light[i-2*w];
      edges[i]=Math.sqrt(a*a+b*b);
    }
    ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
    // Emit sections from back to front. Lines run along the relief of
    // successive ridges and fan out as they approach the viewer.
    function section(top,bottom,rows,cols,warp,spread,tone,stepY=0){
      const prev=[],step=w/cols;
      for(let j=0;j<=rows;j++){
        const v=j/rows;
        ctx.beginPath();
        for(let n=-9;n<=cols+9;n++){
          const u=n*step, x=540+(u-540)*(1+spread*v)+warp*v*(Math.sin(.021*u+1.5*v)+1.7*Math.cos(.009*u));
          const xx=Math.max(0,Math.min(w-1,Math.round(x)));
          const lo=top(xx),hi=bottom(xx),relief=4*v*(1-v)*clip((hi-lo)/50);
          let y=lo+(stepY?stepY*j:(hi-lo)*v);
          if(stepY&&y>hi)break;
          const sample=light[Math.round(y)*w+xx];
          y+=relief*warp*(.75*Math.sin(x*.031+v*3)+.61*Math.sin(x*.059-v*6)+.48*Math.cos(x*.102+v*17)+(114-sample)*.028);
          if(n===-9||hi-lo<2)ctx.moveTo(x,y);else ctx.lineTo(x,y);
          if(j&&n%3===0&&hi-lo>2&&prev[n]){const [a,b]=prev[n];ctx.moveTo(a,b);ctx.lineTo(x,y)}
          prev[n]=[x,y];
        }
        ctx.strokeStyle='rgba(255,255,255,'+(j?(.57+.38*Math.cos(j*2.3)**2)*tone:1)+')';
        ctx.lineWidth=j?1.22:2.2;ctx.stroke();
      }
    }
    const peak=new Float32Array(w);
    for(let x=0;x<w;x++)for(let i=-7;i<=7;i++)peak[x]+=crest[Math.max(0,Math.min(w-1,x+i))]/15;
    const sky=x=>peak[x],back=x=>Math.min(700,Math.max(sky(x),696-.413*Math.max(0,x-259)-.222*Math.max(0,x-516)+4*Math.sin(x*.018)));
    const trees=x=>876-15*Math.sin(x*.006)+10*Math.cos(x*.008);
    section(sky,back,34,147,3.7,.09,.92,7.1);
    section(back,trees,40,168,3.8,.19,.82);
    section(trees,x=>1210+8*Math.sin(x*.007),27,74,1.05,.62,.61);
    section(x=>1212-17*Math.sin(x*.009),x=>1610+13*Math.cos(x*.009),20,61,1.3,.32,.57);
    const mesh=ctx.getImageData(0,0,w,h).data;
    for(let j=0,i=0,y=0;y<h;y++){
      const fall=y/h;
      for(let x=0;x<w;x++,i+=4,j++){
        const l=light[j],m=edges[j],line=mesh[i]/255;
        if(y<crest[x]-2&&line<.01){
          const cloud=(l-175)*.118;
          p[i]=26+cloud;p[i+1]=46+cloud-y*.019;p[i+2]=77+cloud-y*.054;
          continue;
        }
        const dx=light[j+2]-light[j-2],dy=light[j+2*w]-light[j-2*w];
        const ax=Math.abs(dx),ay=Math.abs(dy);
        const d=ax>2*ay?1:ay>2*ax?w:dx*dy>0?w+1:w-1;
        const stronger=Math.max(edges[j-d]||0,edges[j+d]||0);
        const strong=clip((m-6)/54)*clip(.5*Math.min(x-1,w-2-x,h-3-y)),thin=clip(1-(stronger-m)/Math.max(2,m*.19));
        const mountain=clip((694-y)/95), near=clip((y-1350)/240);
        const snow=smooth((l-76)/84);
        const grid=line*(mountain*.71+(.095+.68*snow)*(1-mountain));
        let e=strong*(.11+.89*thin)*(.99-.53*mountain-.16*near);
        const z=Math.min(1,Math.max(e,grid)+.23*Math.min(e,grid));
        const shade=(l-100)*.075+12*(1-fall);
        p[i]=19+shade+184*z;p[i+1]=27+shade+198*z;p[i+2]=38+shade+202*z;
      }
    }
    ctx.putImageData(img,0,0);
    return canvas;
  }
  // A second, depth-aware construction pass uses the live aerial camera.
  // Geometry is read from the already-resolved scene, before the fog pass.
  // The colour render stays untouched, both in the viewer and offline.
  function aerial(){
    if(typeof beauty==='undefined'||!beauty||!beauty.depthTexture||
       typeof renderer==='undefined'||typeof T==='undefined')return null;
    const width=typeof renderMode!=='undefined'&&renderMode?w:Math.min(w,Math.max(450,Math.round(beauty.width/9)*9));
    const height=width*16/9;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(width,height);
    const bytes=new Uint8Array(pixels.data.buffer);
    const rt=new T.WebGLRenderTarget(width,height,{depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
    const pass=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const uni={image:{value:null},dep:{value:null},worldRay:{value:new T.Matrix4()},
      origin:{value:new T.Vector3()},pixel:{value:new T.Vector2(1/width,1/height)},
      nearFar:{value:new T.Vector2()}};
    const mat=new T.ShaderMaterial({uniforms:uni,depthTest:false,depthWrite:false,toneMapped:false,
      vertexShader:`varying vec2 v;
        void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 v;uniform sampler2D dep,image;
        uniform mat4 worldRay;
        uniform vec2 pixel,nearFar;
        uniform vec3 origin;
        float rangeAt(vec2 p){
          float z=texture2D(dep,p).x;
          return nearFar.x/max(1.e-6,1.-z*(1.-nearFar.x/nearFar.y));
        }
        float luma(vec2 p){return sqrt(max(0.,dot(texture2D(image,p).rgb,vec3(.225,.662,.113))));}
        void main(){
          float z=rangeAt(v);
          vec3 ray=(worldRay*vec4(v*2.-1.,1.,1.)).xyz;
          vec3 xyz=origin+ray*z;
          vec2 ex=vec2(pixel.x,0.),ey=vec2(0.,pixel.y);
          float a=luma(v),xp=luma(v+ex),xm=luma(v-ex),yp=luma(v+ey),ym=luma(v-ey);
          float dx=max(abs(xp-a),abs(a-xm)),dy=max(abs(yp-a),abs(a-ym));
          float relief=abs((xp+xm+yp+ym)*.25-a);
          float edge=smoothstep(.035,.335,length(vec2(dx,dy))+.91*relief);
          float zx=rangeAt(v+ex),zm=rangeAt(v-ex),zp=rangeAt(v+ey),zn=rangeAt(v-ey);
          float front=max(max(zx,zm),max(zp,zn))-z;
          float rim=smoothstep(.26,1.75,front);
          // The grid is measured in metres and turns with the scene. A
          // separate height contour traces chimneys and steep roof planes.
          vec2 xz=xyz.xz;
          vec2 uv=vec2(.943*xz.x-.333*xz.y,.333*xz.x+.943*xz.y)/1.42;
          vec2 fw=clamp(fwidth(uv),vec2(.006),vec2(.29));
          vec2 dd=abs(fract(uv+.5)-.5)/fw;
          vec2 bands=1.-smoothstep(vec2(.065),vec2(.96),dd);
          float ground=1.-smoothstep(.4,2.8,xyz.y);
          float floorGrid=(.24*max(bands.x,bands.y)+.39*bands.x*bands.y)*(.39+.61*ground);
          float level=xyz.y/.58;
          float dh=clamp(fwidth(level),.003,.9);
          float roofGrid=(1.-smoothstep(.16,.95,abs(fract(level+.5)-.5)/dh))*(1.-ground)*.25;
          float mask=1.-smoothstep(.9,3.75,max(max(zx,zm)-min(zx,zm),max(zn,zp)-min(zn,zp)));
          float ink=clamp(max(.88*rim,.78*edge)+.14*min(rim,edge)+
                        max(floorGrid,roofGrid)*mask,0.,1.);
          vec3 paper=vec3(.050,.083,.135)+a*vec3(.046,.052,.059);
          float foliage=.22*smoothstep(4.7,10.2,xyz.y);
          vec3 c=mix(paper,vec3(.773,.877,.948),ink*(.92-foliage));
          gl_FragColor=vec4(c,1.);
        }`});
    const plane=new T.PlaneGeometry(2,2);pass.add(new T.Mesh(plane,mat));
    return {
      frame(){
        uni.image.value=beauty.texture;uni.dep.value=beauty.depthTexture;
        uni.worldRay.value.copy(cam.matrixWorld).setPosition(0,0,0).multiply(cam.projectionMatrixInverse);
        uni.origin.value.copy(cam.position);
        if(typeof overlook!=='undefined'){
          uni.origin.value.multiply(invertHill).add(overlook);
          uni.worldRay.value.premultiply(new T.Matrix4().makeScale(-1,1,-1));
        }
        uni.nearFar.value.set(cam.near,cam.far);
        const old=renderer.getRenderTarget();
        try{
          renderer.setRenderTarget(rt);renderer.render(pass,eye);
          renderer.readRenderTargetPixels(rt,0,0,width,height,bytes);
        }finally{renderer.setRenderTarget(old)}
        ctx.putImageData(pixels,0,0);
        return canvas
      },
      dispose(){rt.dispose();plane.dispose();mat.dispose()}
    }
  }
  function band(k,progress,back){
    const pos=-.27+1.54*progress,y=1-pos;
    const grad=k.createLinearGradient(w*.5-.047*h,(y+.103)*h,w*.5+.047*h,(y-.103)*h);
    for(let i=0;i<=8;i++){
      const f=smooth(i/8);
      grad.addColorStop(i/8,'rgba(0,0,0,'+(back?f:1-f)+')');
    }
    k.save();k.globalCompositeOperation='destination-in';k.fillStyle=grad;k.fillRect(0,0,w,h);k.restore();
  }
  function canvas2d(){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    return c.getContext('2d')
  }
  let air,ridge;
  function reset(){
    if(air)air.dispose();
    air=ridge=sheet=layer=null;
  }
  return function paintScan(target,t,W,H){
    const split=4.80;
    if(t<last||t>=end)reset();
    last=t;
    if(t<=begin||t>=end)return;
    if(!layer)layer=canvas2d();
    const k=layer;
    k.clearRect(0,0,w,h);
    if(t<split){
      if(!sheet)sheet=surface();
    }else{
      if(!air)air=aerial();
      if(air)k.drawImage(air.frame(),0,0,w,h);
    }
    // Hold the mountain pose across the actual camera cut. The eye travels
    // towards the village on the ridge; the new view first opens there.
    if(sheet&&t<5.095){
      if(!ridge)ridge=canvas2d();
      const p=ridge;p.clearRect(0,0,w,h);
      const x=.496*w,y=.636*h;
      const run=clip((t-4.57)/.515),e=run*run;
      p.save();p.translate(x,y-178*e);p.scale(1+.67*e,1+.67*e);
      p.drawImage(sheet,-x,-y);p.restore();
      if(t<4.60)band(p,clip((t-begin)/.40),false);
      if(t>=split){
        const f=clip((t-split)/.295);
        p.save();p.translate(x,y-178*e);p.scale(1.24,1);
        const distance=1870*f-295;
        const g=p.createRadialGradient(0,0,0,0,0,2020);
        for(let i=0;i<=10;i++){
          const r=clip((distance+(i/10-.5)*525)/2020);
          g.addColorStop(r,'rgba(0,0,0,'+smooth(i/10)+')');
        }
        p.globalCompositeOperation='destination-in';p.fillStyle=g;p.fillRect(-w,-h,w*2,h*2);p.restore();
      }
      k.drawImage(p.canvas,0,0);
    }
    if(t>5.105)band(k,clip((t-5.105)/(end-5.105)),true);
    // The album uses half-size coordinates. Do not inherit its 2x scale
    // while the photo and the wire pass share the same overlay canvas.
    target.save();target.setTransform(target.canvas.width/W,0,0,target.canvas.height/H,0,0);
    target.drawImage(k.canvas,0,0,W,H);target.restore();
  };
})();
