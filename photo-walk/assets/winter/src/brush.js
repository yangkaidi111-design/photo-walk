// Dormant rose and willow stems protrude from the wind-packed lip. A fork shares its
// parent radius and direction, so the clumps keep their silhouettes in close parallax.
function snowWillow(){
 let p=[],c=[],idx=[],g=new T.BufferGeometry(),seed=728062;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const range=(lo,hi)=>lo+(hi-lo)*rng(),up=new V(0,1,0),east=new V(1,0,0);
 function stem(a,b,ra,rb,tint,top=false){
  const ax=b.clone().sub(a).normalize(),U=ax.clone().cross(abs(ax.y)>.96?east:up).normalize(),W=ax.clone().cross(U);
  let at=p.length/3;
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){
    const x=j*2*PI/5,d=U.clone().multiplyScalar(cos(x)).addScaledVector(W,sin(x)),v=(i?b:a).clone().addScaledVector(d,i?rb:ra);
    p.push(v.x,v.y,v.z);
    const k=(top&&d.y>.02?.94:.62+.43*rng());c.push(tint.r*k,tint.g*k,tint.b*k)
  }
  for(let j=0;j<5;j++){let k=at+j,l=at+(j+1)%5;idx.push(k,l,k+5,l,l+5,k+5)}
 }
 const snow=new C(0xe7eded),rose=new C(0x804428);
 const bark=[0x674c40,0x533227,0x51352e,0x836350,0x82705f,0x956445].map(c=>new C(c));
 function reach(o,az,len,rad,slope,depth,tint){
    let a=o.clone();
    for(let i=0;i<4;i++){
      let z=az+range(-.32,.32),r=range(.185,.36)*len,t=slope+range(-.14,.09);
      const ds=new V(cos(z)*sin(t),cos(t),sin(z)*sin(t)).multiplyScalar(r);
      const b=a.clone().add(ds),v=rad*(1-i*.216);
      stem(a,b,v,v*.73,tint);
      if(i===3&&depth===0&&rng()<.56){
         const end=b.clone().addScaledVector(ds,.18);
         stem(b,end,.0023,.0008,rng()>.46?rose:tint)
      }
      if((depth===0&&rng()<.152)||(rad>.004&&rng()<.42)){
        const off=new V(.0009,v*.85,0);
        stem(a.clone().add(off).lerp(b,.12),b.clone().add(off),.00065+v*range(.64,1.32),.0004+v*range(.48,1.23),snow,true);
      }
      if(depth>0&&i<3&&rng()>.136){
        const side=(i%2?-1:1)*range(.58,1.47);
        reach(b,z+side,len*range(.18,.49),rad*.48,range(.27,1.16),depth-1,tint);
      }
      slope*=.86;
      a=b
    }
 }
 function patch(x,z,h,n){
   for(let j=0;j<n;j++){
    const a=range(0,2*PI),d=h*range(.09,.46),X=x+cos(a)*d,Z=z+sin(a)*d;
    const pen=new V(X,heightAt(X,Z)-.055,Z);
    reach(pen,a,h*range(.51,1.12),range(.0039,.0085)*pow(h,.7),range(.13,1.32),h>.38?2:1,bark[floor(6*rng())]);
   }
 }
 for(const [x,z,h,n] of [[-.83,-1.62,.54,11],[-1.29,-1.86,.71,13],[-1.5,-1.34,.38,9],[-.53,-2.39,.23,7],[2.22,-1.22,.48,12],[2.51,-1.53,.73,10],[2.76,-1.82,.38,14],[1.55,-2.18,.31,6],[-3.36,-1.12,.52,12],[-3.9,-.44,.62,8],[-3.01,-2.23,.2,5],[-4.78,3.74,.76,7],[4.9,2.73,.66,8],[3.9,6.4,.41,9]])patch(x,z,h,n);
 for(let i=0;i<66;i++){
   const x=range(-6,6);
   if(x>-.32&&x<1.34||abs(x+2.24)<.33)continue;
   patch(x,range(-2.72,-1.67),range(.14,.34),floor(range(2,6)))
 }
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
 g.setIndex(idx);g.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide});
 const mesh=new T.Mesh(g,mat);mesh.name='Snow willow';mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
}
