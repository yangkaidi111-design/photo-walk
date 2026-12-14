(async()=>{
 const [pan,sky,day,entry,polar,...extras]=await Promise.all([
   loadPic('pan'),loadPic('night'),loadPic('day'),loadPic('cover'),loadPic('polar'),...WINTER.extras.map(loadPic)
 ]);
 poster=entry;albumSetup({pan,entry,extras});mobileSize();buildLandscape(pan,sky,day,polar);addTerrain();snowWillow();particles();
 if(typeof buildForest==='function')wood=buildForest(T,scene,heightAt);
 uphillTrees();weather(0,true);if(typeof initialize==='function')initialize();
 window.addEventListener('resize',mobileSize);
 let stamp=performance.now();
 frame(.016);
 if(renderMode){
   startFilm();
   window.albumCamera=()=>{
     const angles=new T.Euler().setFromQuaternion(cam.quaternion,"YXZ");
     return {x:cam.position.x,y:cam.position.y,z:cam.position.z,pitch:angles.x*180/Math.PI,roll:angles.z*180/Math.PI,fov:cam.fov};
   };
   // Advance the walking state even when the first requested frame is
   // inside a clip. The exporter normally calls this at 30 Hz.
   let prior=-1/30,previousImage;
   window.albumFrame=(t)=>{
     if(!Number.isFinite(t)||t<0||t>50)throw Error('时间应在 0 至 50 秒之间');
     if(t<prior)throw Error('请按时间递增导出。回到片头时请重载页面。');
     if(t===prior)return previousImage;
     while(t-prior>1/30+1e-8){
       const next=prior+1/30;
       window.movieFrame(next,1/30,t<5.1&&prior<4.5&&next>=4.5,false);
       prior=next;
     }
     previousImage=window.movieFrame(t,t-prior,true,false);
     prior=t;
     return previousImage;
   };
 }
 q('wait').hidden=true;window.ready=window.albumReady=true;
 function animate(t){let dt=clamp((t-stamp)*.001,.001,.054);stamp=t;frame(dt);requestAnimationFrame(animate)}
 if(!renderMode)requestAnimationFrame(animate)
})().catch(e=>{window.albumError=String(e.message||e);q('wait').innerText='请使用较新版本的浏览器打开，并开启硬件加速。';console.error(e.stack)})
