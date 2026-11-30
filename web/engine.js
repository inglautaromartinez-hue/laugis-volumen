/* Coordinates are metres in a local Z-up frame after orient(). */
'use strict';
const Volume = (() => {
  function check(ok, message) { if (!ok) throw new Error(message); }
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function validatePolygon(p) {
    check(p.length >= 3, 'Marcá al menos tres vértices del pie del acopio.');
    function on(a,b,c) { return Math.abs(cross(a,b,c))<1e-9 && c[0]>=Math.min(a[0],b[0])-1e-9 && c[0]<=Math.max(a[0],b[0])+1e-9 && c[1]>=Math.min(a[1],b[1])-1e-9 && c[1]<=Math.max(a[1],b[1])+1e-9; }
    for(let i=0;i<p.length;i++){
      let a=p[i],b=p[(i+1)%p.length];
      check(Math.hypot(a[0]-b[0],a[1]-b[1])>0.001,'Hay vértices repetidos.');
      for(let j=i+2;j<p.length;j++){
        if(i===0 && j===p.length-1) continue;
        let c=p[j],d=p[(j+1)%p.length];
        check(!(cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0) && !on(a,b,c)&&!on(a,b,d)&&!on(c,d,a)&&!on(c,d,b),'El contorno se cruza. Corregí sus vértices.');
      }
    }
  }
  function plane(p) {
    check(p.length>=3,'Marcá tres o más puntos de piso visible.');
    const mean=[0,0,0]; for(const a of p) for(let k=0;k<3;k++) mean[k]+=a[k]/p.length;
    let xx=0,yy=0,xy=0,xz=0,yz=0;
    for(const a of p){let x=a[0]-mean[0],y=a[1]-mean[1],z=a[2]-mean[2];xx+=x*x;yy+=y*y;xy+=x*y;xz+=x*z;yz+=y*z;}
    const det=xx*yy-xy*xy; check(det>1e-7*(xx+yy)**2,'Separá los puntos de piso alrededor de la pila. Están alineados o coinciden.');
    const a=(xz*yy-yz*xy)/det,b=(yz*xx-xz*xy)/det,c=mean[2]-a*mean[0]-b*mean[1];
    const rms=Math.sqrt(p.reduce((s,q)=>s+(q[2]-a*q[0]-b*q[1]-c)**2,0)/p.length);
    return {a,b,c,rms};
  }
  function inside(x,y,p){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
  function measure(points,polygon,ground,step){
    validatePolygon(polygon);const base=plane(ground);
    check(Number.isFinite(step)&&step>=0.02&&step<=5,'Elegí una celda de 0,02 a 5 m.');
    const x0=Math.min(...polygon.map(p=>p[0])),y0=Math.min(...polygon.map(p=>p[1]));
    const nx=Math.ceil((Math.max(...polygon.map(p=>p[0]))-x0)/step),ny=Math.ceil((Math.max(...polygon.map(p=>p[1]))-y0)/step);
    check(nx*ny>0 && nx*ny*polygon.length<=4000000,'Ajustá el contorno o aumentá el tamaño de celda.');
    const sums=new Float64Array(nx*ny),counts=new Uint32Array(nx*ny);
    for(let i=0;i<points.length;i+=3){let x=points[i],y=points[i+1],ix=Math.floor((x-x0)/step),iy=Math.floor((y-y0)/step);
      if(ix<0||iy<0||ix>=nx||iy>=ny||!inside(x,y,polygon))continue;
      let k=iy*nx+ix;sums[k]+=points[i+2]-base.a*x-base.b*y-base.c;counts[k]++;
    }
    let area=0,covered=0,volume=0,missing=[],occupied=0;
    for(let k=0;k<counts.length;k++){
      const x=x0+(k%nx)*step,y=y0+Math.floor(k/nx)*step;let sub=0;
      for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(inside(x+(a+.5)*step/4,y+(b+.5)*step/4,polygon))sub++;
      const patch=sub*step*step/16;if(!patch)continue;area+=patch;
      if(counts[k]){covered+=patch;volume+=patch*Math.max(0,sums[k]/counts[k]);occupied++;}
      else missing.push([x,y]);
    }
    check(area>0&&occupied>0,'No hay superficie medida dentro de ese contorno.');
    return {volume,area,covered,coverage:covered/area,complete:missing.length===0,missing,base,step,occupied};
  }
  function parse(buffer,name) {
    const bytes=new Uint8Array(buffer), decoder=new TextDecoder();
    check(buffer.byteLength<=48*1024*1024,'El máximo es 48 MB. Recortá el escaneo en origen.');
    if(!/\.ply$/i.test(name)){
      let coords=[],lineNo=0;
      for(let line of decoder.decode(bytes).split(/\r?\n/)){lineNo++;line=line.trim();if(!line||line.startsWith('#'))continue;
        let v=line.split(/[\s,;]+/).slice(0,3).map(Number);
        check(v.length===3&&v.every(Number.isFinite),'Fila XYZ inválida: '+lineNo+'. Usá X Y Z con punto decimal.');
        coords.push(...v);check(coords.length<=3000000,'Máximo un millón de puntos.');
      }
      check(coords.length>=9,'El archivo contiene menos de tres puntos.');return new Float64Array(coords);
    }
    const header=decoder.decode(bytes.subarray(0,65536));const end=/^end_header\r?\n/m.exec(header);
    check(header.startsWith('ply')&&end,'Cabecera PLY inválida.');
    const offset=new TextEncoder().encode(header.slice(0,end.index+end[0].length)).length;
    const lines=header.slice(0,end.index).trim().split(/\r?\n/);let props=[],element='',n=0,format='';
    for(const line of lines){const [op,a,b]=line.trim().split(/\s+/);
      if(op==='format')format=a;
      if(op==='element'){check(n||a==='vertex'||Number(b)===0,'Se requieren vértices como primer elemento del PLY.');element=a;if(a==='vertex')n=Number(b);}
      if(op==='property'&&element==='vertex'){check(a!=='list','Propiedad de vértice no compatible.');props.push([a,b]);}
    }
    check(Number.isInteger(n)&&n>=3&&n<=1000000,'Se requieren entre 3 y 1.000.000 de vértices.');
    const ids=['x','y','z'].map(k=>props.findIndex(p=>p[1]===k));check(ids.every(i=>i>=0),'Faltan las coordenadas x, y, z.');
    let out=new Float64Array(n*3);
    if(format==='ascii'){const body=decoder.decode(bytes.subarray(offset)).trim().split(/\r?\n/);check(body.length>=n,'PLY incompleto.');
      for(let i=0;i<n;i++){const fields=body[i].trim().split(/\s+/);for(let j=0;j<3;j++)out[3*i+j]=Number(fields[ids[j]]);}
    } else {
      check(['binary_little_endian','binary_big_endian'].includes(format),'Formato PLY desconocido.');
      const types={char:'Int8',uchar:'Uint8',int8:'Int8',uint8:'Uint8',short:'Int16',ushort:'Uint16',int16:'Int16',uint16:'Uint16',float:'Float32',float32:'Float32',double:'Float64',float64:'Float64',int:'Int32',uint:'Uint32',int32:'Int32',uint32:'Uint32'};
      let stride=0;const layout=props.map(([t])=>{const type=types[t];check(type,'Tipo PLY no compatible.');const start=stride;stride+=Number(type.match(/\d+/)[0])/8;return {type,start};});
      check(offset+n*stride<=bytes.length,'Datos PLY truncados.');const dv=new DataView(buffer);
      for(let i=0;i<n;i++)for(let j=0;j<3;j++){const f=layout[ids[j]];out[3*i+j]=dv['get'+f.type](offset+i*stride+f.start,format==='binary_little_endian');}
    }
    check(out.every(Number.isFinite),'La nube contiene coordenadas inválidas.');return out;
  }
  function orient(raw,up,unit){let out=new Float64Array(raw.length);for(let i=0;i<raw.length;i+=3){
    let x=(raw[i]-raw[0])*unit,y=(raw[i+1]-raw[1])*unit,z=(raw[i+2]-raw[2])*unit;
    out.set(up==='Y'?[x,-z,y]:[x,y,z],i);
  }return out;}
  return {measure,parse,orient,plane};
})();
if(typeof module!=='undefined')module.exports=Volume;
