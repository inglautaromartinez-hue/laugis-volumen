'use strict';
const PhotoGeometry=(()=>{
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const scale=(v,k)=>v.map(x=>x*k),sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const norm=v=>Math.hypot(...v),unit=v=>scale(v,1/norm(v));
 const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
 function solve(matrix,values){
  const a=matrix.map((row,i)=>[...row,values[i]]),n=a.length;
  for(let i=0;i<n;i++){
   let pivot=i;for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[pivot][i]))pivot=j;
   assert(Math.abs(a[pivot][i])>1e-10,'Geometría insuficiente. Cambiá de posición.');
   [a[i],a[pivot]]=[a[pivot],a[i]];const k=a[i][i];a[i]=scale(a[i],1/k);
   for(let j=0;j<n;j++)if(i!==j)a[j]=sub(a[j],scale(a[i],a[j][i]));
  }return a.map(row=>row[n]);
 }
 function camera(corners,w,h,side){
  assert(side>0&&Number.isFinite(side),'Ingresá el lado medido de la marca.');
  const m=Math.max(w,h),coords=[[0,0],[1,0],[1,-1],[0,-1]],a=[],b=[];
  for(let i=0;i<4;i++){
   const [x,y]=coords[i],u=(corners[i].x-w/2)/m,v=(corners[i].y-h/2)/m;
   assert(Math.hypot(corners[i].x-corners[(i+1)%4].x,corners[i].y-corners[(i+1)%4].y)>m*.045,'La marca ocupa pocos píxeles. Acercate o usá una marca mayor.');
   a.push([x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]);b.push(u,v);
  }
  const H=solve(a,b),u=[H[0],H[3]],v=[H[1],H[4]],p=H[6],q=H[7];
  const lhs=[p*q,p*p-q*q],rhs=[-dot(u,v),dot(v,v)-dot(u,u)];
  assert(norm(lhs)>.00015,'La vista es demasiado frontal. Fotografiá la marca en diagonal.');
  const f=Math.sqrt(dot(lhs,rhs)/dot(lhs,lhs));assert(f>.28&&f<2.2,'Calibración inestable. Usá la cámara 1×, con la marca nítida y oblicua.');
  const c1=[u[0]/f,u[1]/f,p],c2=[v[0]/f,v[1]/f,q];
  const x=unit(c1),y=unit(sub(c2,scale(x,dot(x,c2)))),z=cross(x,y);
  const t=scale([H[2]/f,H[5]/f,1],2*side/(norm(c1)+norm(c2)));
  const R=[x,y,z],center=R.map(axis=>-dot(axis,t));
  assert(center[2]>0,'La marca debe estar en el piso y verse completa.');
  function project(P){const a=add(t,add(scale(x,P[0]),add(scale(y,P[1]),scale(z,P[2]))));assert(a[2]>0,'Punto detrás de la cámara.');return [w/2+m*f*a[0]/a[2],h/2+m*f*a[1]/a[2]];}
  const residual=Math.max(...coords.map(([i,j],k)=>norm(sub(project([i*side,j*side,0]),[corners[k].x,corners[k].y]))));
  assert(residual<Math.max(2.5,m*.0025),'La marca se reproyecta con demasiado error. Repetí la foto.');
  return {center,project,residual,ray:([u,v])=>unit(R.map(axis=>dot(axis,[(u-w/2)/(m*f),(v-h/2)/(m*f),1])))};
 }
 function onFloor(cam,p){const r=cam.ray(p);assert(r[2]<-.05,'El punto queda muy cerca del horizonte.');return add(cam.center,scale(r,-cam.center[2]/r[2]));}
 function triangulate(camA,a,camB,b,size){
  const u=camA.ray(a),v=camB.ray(b),d=sub(camB.center,camA.center),k=dot(u,v);
  assert(1-k*k>Math.sin(7*Math.PI/180)**2,'Las vistas tienen poca separación angular. Movete hacia un costado y repetí.');
  const t=(dot(d,u)-k*dot(d,v))/(1-k*k),s=k*t-dot(d,v);
  assert(t>0&&s>0,'La posición triangulada es inválida.');
  const pt=scale(add(add(camA.center,scale(u,t)),add(camB.center,scale(v,s))),.5);
  const err=Math.max(norm(sub(camA.project(pt),a)),norm(sub(camB.project(pt),b)));
  assert(err<Math.max(3,size*.004),'Las marcas no coinciden entre fotos. Volvé a señalar el mismo detalle.');
  assert(pt[2]>0,'Ese punto debe quedar por encima del piso.');return {pt,err,angle:Math.acos(Math.max(-1,Math.min(1,k)))*180/Math.PI};
 }
 const area2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function mesh(rim,top){
  assert(rim.length>=3&&top.length>=1,'Marcá el pie de la pila y al menos un punto elevado en dos fotos.');
  let outline=[...rim];const signed=outline.reduce((sum,p,i)=>sum+area2([0,0],p,outline[(i+1)%outline.length]),0);
  if(signed<0)outline.reverse();
  const tol=Math.max(1e-10,Math.abs(signed)*1e-9);
  for(let i=0;i<outline.length;i++)for(const [j,p] of outline.entries()){
   if(j===i||j===(i+1)%outline.length)continue;
   assert(area2(outline[i],outline[(i+1)%outline.length],p)>tol,'Marcá el borde de una sola pila convexa en orden, sin repetir vértices.');
  }
  for(const p of top){
   assert(p[2]>0&&outline.every((a,i)=>area2(a,outline[(i+1)%outline.length],p)>tol),'Los puntos de superficie deben estar dentro del contorno y encima del piso.');
  }
  let triangles=outline.map((p,i)=>[p,outline[(i+1)%outline.length],top[0]]);
  for(const p of top.slice(1)){
   let count=0;const next=[];
   for(const tri of triangles){
    const edges=tri.map((a,i)=>area2(a,tri[(i+1)%3],p));
    if(edges.some(x=>x < -tol)){next.push(tri);continue;}
    assert(!tri.some(a=>Math.hypot(a[0]-p[0],a[1]-p[1])<Math.sqrt(tol)),'Hay dos muestras en la misma posición.');
    count++;tri.forEach((a,i)=>{if(edges[i]>tol)next.push([a,tri[(i+1)%3],p]);});
   }
   assert(count>0,'Punto fuera de la superficie.');triangles=next;
  }
  let volume=0,area=0;for(const [a,b,c] of triangles){const patch=area2(a,b,c)/2;volume+=patch*(a[2]+b[2]+c[2])/3;area+=patch;}
  return {volume,area,triangles};
 }
 return {camera,onFloor,triangulate,mesh};
})();
if(typeof module!=='undefined')module.exports=PhotoGeometry;
