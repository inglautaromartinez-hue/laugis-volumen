const test=require('node:test'),assert=require('node:assert/strict'),G=require('../web/photo-geometry');
const length=.8,w=1000,h=800;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]),unit=v=>v.map(x=>x/Math.hypot(...v)),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function view(center){const forward=unit(sub([0,0,0],center)),right=unit(cross(forward,[0,0,1])),down=cross(forward,right);const project=p=>{const v=sub(p,center),z=dot(forward,v);return [w/2+900*dot(right,v)/z,h/2+900*dot(down,v)/z];};
 const corners=[[0,0,0],[length,0,0],[length,-length,0],[0,-length,0]].map(p=>{const [x,y]=project(p);return {x,y};});return {project,cam:G.camera(corners,w,h,length),corners};}
const a=view([-2,-3,2]),b=view([2,-3,2]),rim=[[0,0,0],[2,0,0],[2,2,0],[0,2,0]],apex=[1,1,3];
test('la marca recupera cámara, piso, cresta y pirámide de 4 m³',()=>{
 const foot=rim.map(p=>G.onFloor(a.cam,a.project(p)));const top=G.triangulate(a.cam,a.project(apex),b.cam,b.project(apex),w);
 assert.ok(Math.hypot(...sub(top.pt,apex))<1e-8);
 assert.ok(Math.abs(G.mesh(foot,[top.pt]).volume-4)<1e-8);
});
test('refinar un punto sobre una arista interna conserva la superficie',()=>assert.equal(G.mesh(rim,[apex,[.5,.5,1.5]]).volume,4));
test('rechaza marca pequeña, frontalidad, base cóncava, puntos fuera y fotos duplicadas',()=>{
 assert.throws(()=>G.camera(a.corners.map(({x,y})=>({x:x*.01,y:y*.01})),w,h,length));
 assert.throws(()=>G.camera([{x:20,y:20},{x:200,y:20},{x:200,y:200},{x:20,y:200}],w,h,length));
 assert.throws(()=>G.mesh([rim[0],rim[1],[.2,.2,0],rim[2],rim[3]],[apex]));
 assert.throws(()=>G.mesh(rim,[[4,4,2]]));assert.throws(()=>G.triangulate(a.cam,a.project(apex),a.cam,a.project(apex),w));
});
