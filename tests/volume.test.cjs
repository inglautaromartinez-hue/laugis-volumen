const test=require('node:test'),a=require('node:assert/strict'),v=require('../web/engine');
const base=[[0,0,1],[2,0,1.2],[0,2,1.4],[2,2,1.6]],ring=[[0,0],[2,0],[2,2],[0,2]];
const cloud=[];for(let x=.125;x<2;x+=.25)for(let y=.125;y<2;y+=.25)cloud.push(x,y,3+.1*x+.2*y);
test('prisma de 8 m³ sobre plano inclinado',()=>{const r=v.measure(cloud,ring,base,.25);a.ok(r.complete);a.ok(Math.abs(r.volume-8)<1e-8);a.equal(r.area,4);});
test('faltantes excluidos del subtotal',()=>{const r=v.measure(cloud.slice(3),ring,base,.25);a.equal(r.complete,false);a.equal(r.missing.length,1);a.ok(Math.abs(r.volume-7.875)<1e-8);});
test('contorno cruzado y piso degenerado',()=>{a.throws(()=>v.measure(cloud,[ring[0],ring[2],ring[1],ring[3]],base,.25),/cruza/);a.throws(()=>v.plane([[0,0,0],[1,1,0],[2,2,0]]),/alineados/);});
test('XYZ métrico con Y arriba y centímetros',()=>{const raw=v.parse(new TextEncoder().encode('10 20 30\n110 220 330\n1 3 4').buffer,'s.xyz');a.deepEqual(Array.from(v.orient(raw,'Y',.01).slice(3,6)),[1,-3,2]);});
for(const format of ['ascii','binary_little_endian','binary_big_endian'])test(format,()=>{let head='ply\nformat '+format+' 1.0\nelement vertex 3\nproperty uchar red\nproperty float z\nproperty float x\nproperty float y\nend_header\n';let body;
if(format==='ascii')body=Buffer.from('9 1 2 3\n9 1 2 3\n9 1 2 3');else{body=Buffer.alloc(39);for(let i=0;i<3;i++)for(let k=0;k<3;k++)body[format.includes('little')?'writeFloatLE':'writeFloatBE'](k+1,i*13+1+k*4);}
a.deepEqual(Array.from(v.parse(Uint8Array.from(Buffer.concat([Buffer.from(head),body])).buffer,'s.ply')),[2,3,1,2,3,1,2,3,1]);});
