'use strict';
const $=id=>document.getElementById(id),num=(v,d=2)=>v.toLocaleString('es-AR',{maximumFractionDigits:d});
const pages=['inicio','medir','fotos','historial','tutorial'];
let raw=null,points=null,ring=[],ground=[],mode='outline',result=null,source='',example=false,view=null,display=null,picking=null;
function page(){const key=pages.includes(location.hash.slice(1))?location.hash.slice(1):'inicio';pages.forEach(k=>$(k).hidden=k!==key);if(key!=='tutorial')$('tutorialPlayer').pause();document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+(key==='fotos'?'medir':key)?'page':'false'));window.scrollTo(0,0);if(key==='medir')draw();if(key==='historial')historyList();if(key==='inicio')wire();}
function go(k){location.hash=k;page();}
function dialog(title,html){$('dtitle').textContent=title;$('dbody').innerHTML=html;$('dialog').showModal();}
const instructions='<p>En <strong>Medir con la cámara</strong>, usá una baldosa cuadrada de lado medido o la marca imprimible y colocala fija sobre el mismo piso horizontal que el pie del acopio. Tomá dos o más fotos desde posiciones distintas sin salir de LauGIS.</p><p>Marcá el borde en orden y reconocé la misma cresta o detalle en dos fotos. Agregá muestras donde cambie la pendiente. La app triangula las alturas y calcula el volumen del modelo.</p><p>En LauGIS nativa para iPhone 16 Pro, <strong>Capturar con LiDAR</strong> abre el sensor directamente y permite medir sin marca impresa.</p>';
$('how').onclick=()=>dialog('Captura en iPhone',instructions);
$('guide').onclick=()=>dialog('Guía de campo',instructions);
$('install').onclick=()=>dialog('Instalar en iPhone','<p>Abrí esta página en Safari. Tocá Compartir, elegí <strong>Agregar a inicio</strong>, activá <strong>Abrir como app web</strong> si aparece y tocá Agregar.</p><p>Con conexión, abrí la app una vez y esperá el aviso de disponibilidad sin conexión. Los informes se guardan en el dispositivo.</p><p id="offline"></p>');
$('close').onclick=()=>$('dialog').close();$('start').onclick=()=>go('medir');
function mound(x,y){return 2.6*Math.max(0,1-Math.hypot(x/4,y/3))*(1+.11*Math.sin(2*x+y));}
function canvas(id){const el=$(id),r=el.getBoundingClientRect(),ratio=Math.min(2,window.devicePixelRatio||1);if(!r.width||!r.height)return null;
  el.width=Math.round(r.width*ratio);el.height=Math.round(r.height*ratio);const c=el.getContext('2d');c.scale(ratio,ratio);return [c,r.width,r.height];}
function wire(){let setup=canvas('wire');if(!setup)return;const [c,w,h]=setup,s=Math.min(w/13,h/5.7);
 const project=(x,y,z)=>[w*.5+(x*.83-y*.62)*s,h*.63+(x*.25+y*.28-z)*s];
 for(let j=-18;j<=18;j++){c.beginPath();for(let i=-24;i<=24;i++){let x=i/5,y=j/5,[u,v]=project(x,y,mound(x,y));if(i===-24)c.moveTo(u,v);else c.lineTo(u,v);}c.strokeStyle=Math.abs(j)>14?'#38625d':'#dba66d';c.lineWidth=.95;c.stroke();}
 for(let i=-22;i<=22;i+=2){c.beginPath();for(let j=-18;j<=18;j++){let x=i/5,y=j/5,[u,v]=project(x,y,mound(x,y));if(j===-18)c.moveTo(u,v);else c.lineTo(u,v);}c.strokeStyle='#86917a';c.lineWidth=.6;c.stroke();}}
function invalidate(){result=null;$('result').hidden=true;$('error').textContent='';}
function rebuild(){
 points=Volume.orient(raw,$('axis').value,+$('unit').value);ring=[];ground=[];invalidate();
 let xmin=Infinity,ymin=Infinity,zmin=Infinity,xmax=-Infinity,ymax=-Infinity,zmax=-Infinity;
 for(let i=0;i<points.length;i+=3){let x=points[i],y=points[i+1],z=points[i+2];xmin=Math.min(x,xmin);ymin=Math.min(y,ymin);zmin=Math.min(z,zmin);xmax=Math.max(x,xmax);ymax=Math.max(y,ymax);zmax=Math.max(z,zmax);}
 view={xmin,ymin,zmin,xmax,ymax,zmax};display=null;
 $('stats').textContent=source+' · '+num(points.length/3,0)+' puntos · '+num(xmax-xmin)+' × '+num(ymax-ymin)+' m en planta · desnivel '+num(zmax-zmin)+' m';
 draw();
}
function loadCloud(data,name,isDemo=false,axis='Z'){
 raw=data;source=name;example=isDemo;$('editor').hidden=false;$('axis').value=axis;$('unit').value='1';$('pile').value=isDemo?'Pila de práctica':name.replace(/\.[a-z]+$/i,'');$('step').value='.20';$('loading').textContent='';setMode('outline');rebuild();go('medir');
}
$('demo').onclick=()=>{
 const coords=[];for(let j=0;j<=120;j++)for(let i=0;i<=160;i++){let x=i*.065,y=j*.065;coords.push(x,y,.018*x+mound(x-5.2,y-3.9));}
 loadCloud(new Float64Array(coords),'Modelo sintético',true);
 ring=Array.from({length:32},(_,k)=>[5.2+4*Math.cos(k*Math.PI/16),3.9+3*Math.sin(k*Math.PI/16)]);
 ground=[[.65,.65,.0117],[9.75,.65,.1755],[9.75,7.15,.1755],[.65,7.15,.0117]];draw();calculate();$('editor').scrollIntoView();};
$('axis').onchange=$('unit').onchange=rebuild;
$('cloud').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>48*1024*1024)throw Error('Recortá el archivo a menos de 48 MB.');$('loading').textContent='Leyendo el escaneo…';await new Promise(r=>setTimeout(r,40));loadCloud(Volume.parse(await f.arrayBuffer(),f.name),f.name);$('editor').scrollIntoView();}catch(err){$('loading').textContent='Importación fallida. '+err.message;}e.target.value='';};
function setMode(m){mode=m;for(const k of ['outline','floor'])$(k).setAttribute('aria-pressed',String(k===m));$('hint').textContent=m==='outline'?'Tocá el pie de la pila, siguiendo el borde en orden. El contorno se cierra automáticamente.':'Tocá puntos de piso visible alrededor del acopio. Cada toque selecciona el punto medido más cercano.';}
$('floor').onclick=()=>setMode('floor');$('outline').onclick=()=>setMode('outline');
function draw(){
 if(!points||$('medir').hidden)return;const setup=canvas('map');if(!setup)return;const [c,w,h]=setup;
 const {xmin,xmax,ymin,ymax,zmin,zmax}=view,s=Math.min((w-32)/Math.max(.01,xmax-xmin),(h-32)/Math.max(.01,ymax-ymin));
 const ox=(w-s*(xmax-xmin))/2,oy=(h-s*(ymax-ymin))/2;
 const uv=(x,y)=>[ox+(x-xmin)*s,h-oy-(y-ymin)*s];
 picking={s,ox,oy,h};if(!display||display.width!==c.canvas.width||display.height!==c.canvas.height){
   display=document.createElement('canvas');display.width=c.canvas.width;display.height=c.canvas.height;const dc=display.getContext('2d');dc.scale(c.canvas.width/w,c.canvas.height/h);
   const bins=Array.from({length:32},(_,k)=>'hsl('+(163-128*k/31)+' 48% '+(42+30*k/31)+'%)');
   const stride=Math.max(1,Math.ceil(points.length/3/95000));
   for(let i=0;i<points.length;i+=3*stride){const [u,v]=uv(points[i],points[i+1]);dc.fillStyle=bins[Math.min(31,Math.floor(31*(points[i+2]-zmin)/Math.max(.001,zmax-zmin)))];dc.fillRect(u-1,v-1,2.5,2.5);}
 }
 c.drawImage(display,0,0,w,h);
 if(result){c.fillStyle='#ed785eb3';for(const [x,y] of result.missing){let [u,v]=uv(x,y);c.fillRect(u,v-result.step*s,result.step*s,result.step*s);}}
 c.strokeStyle='#ffcc88';c.fillStyle='#ffc17612';c.lineWidth=2;c.beginPath();ring.forEach(([x,y],k)=>{const [u,v]=uv(x,y);if(k)c.lineTo(u,v);else c.moveTo(u,v);});c.closePath();c.fill();c.stroke();
 for(const [x,y] of ring){const [u,v]=uv(x,y);c.fillStyle='#ffcd85';c.fillRect(u-3,v-3,6,6);}
 for(const [x,y] of ground){let [u,v]=uv(x,y);c.beginPath();c.arc(u,v,5,0,2*Math.PI);c.fillStyle='#7dffce';c.fill();c.strokeStyle='#073e32';c.stroke();}
 $('counts').textContent=ring.length+' vértices de contorno · '+ground.length+' puntos de piso';}
$('map').onclick=e=>{if(!picking)return;let {s,ox,oy,h}=picking,r=e.target.getBoundingClientRect(),x=view.xmin+(e.clientX-r.left-ox)/s,y=view.ymin+(h-oy-e.clientY+r.top)/s;
 if(mode==='outline'){if(ring.length>=128)return;ring.push([x,y]);}else{let best=(12/s)**2,idx=-1;for(let i=0;i<points.length;i+=3){let d=(points[i]-x)**2+(points[i+1]-y)**2;if(d<best){idx=i;best=d;}}
 if(idx<0){$('error').textContent='Tocá un punto visible del piso.';$('hint').textContent=$('error').textContent;return;}ground.push(Array.from(points.slice(idx,idx+3)));}
 invalidate();draw();};
$('undo').onclick=()=>{(mode==='outline'?ring:ground).pop();invalidate();draw();};
$('clear').onclick=()=>{if(mode==='outline')ring=[];else ground=[];invalidate();draw();};
$('step').oninput=()=>{invalidate();draw();};
function calculate(){invalidate();try{result=Volume.measure(points,ring,ground,+$('step').value);$('result').hidden=false;$('rtype').textContent=(example?'EJEMPLO · ':'')+(result.complete?'VOLUMEN ESTIMADO':'SUBTOTAL OBSERVADO');$('value').textContent=num(result.volume)+' m³';
 $('metrics').textContent='Superficie '+num(result.area)+' m² · Cobertura de celdas '+num(100*result.coverage,1)+' % · Piso '+(ground.length===3?'definido por tres puntos':'con residuo RMS '+num(result.base.rms,3)+' m');
 $('quality').textContent=result.complete?'Todas las celdas tienen muestras. Verificá cresta, escala y piso antes de usar el resultado.':'Faltan '+result.missing.length+' celdas. El subtotal excluye esos huecos. Repetí la captura para informar el volumen completo.';draw();}catch(e){$('error').textContent=e.message;draw();}}
$('calc').onclick=calculate;
const storageKey='laugis-volumen:reports:1';
function records(){return JSON.parse(localStorage.getItem(storageKey)||'[]');}
function report(){let {missing,...r}=result;return {id:Date.now(),fecha:new Date().toISOString(),nombre:$('pile').value.trim()||'Acopio',ejemplo:example,archivo:source,ejeVertical:$('axis').value,metrosPorUnidad:+$('unit').value,origenArchivo:Array.from(raw.slice(0,3)),contornoLocal:ring,pisoLocal:ground,puntos:points.length/3,celdasSinMuestras:missing.length,metodo:'Altura media por celda sobre plano ajustado. Coordenadas locales Z arriba. Cobertura ponderada por área.',resultado:r};}
$('save').onclick=()=>{try{const rows=records();rows.unshift(report());localStorage.setItem(storageKey,JSON.stringify(rows));go('historial');}catch{ $('error').textContent='No se pudo guardar. Revisá el espacio disponible.';}};
function historyList(){const el=$('records');el.replaceChildren();let rows;try{rows=records();}catch{el.textContent='No se pudo leer el almacenamiento local.';return;}if(!rows.length){el.textContent='Todavía no guardaste mediciones en este dispositivo.';return;}
 for(const r of rows){const d=document.createElement('article'),title=document.createElement('h3'),p=document.createElement('p'),btn=document.createElement('button');d.className='panel';title.textContent=r.nombre;p.textContent=(r.ejemplo?'Ejemplo · ':'')+new Date(r.fecha).toLocaleDateString('es-AR')+' · '+(r.fotogrametria?'Por fotos':r.resultado.complete?'Estimado':'Subtotal')+' '+num(r.resultado.volume)+' m³ · Cobertura '+num(100*r.resultado.coverage,1)+' %';if(r.fotogrametria)p.textContent=new Date(r.fecha).toLocaleDateString('es-AR')+' · Por fotos · '+num(r.resultado.volume)+' m³ · '+r.superficie.length+' puntos elevados';btn.textContent='Exportar informe JSON';btn.onclick=()=>{const json=JSON.stringify(r,null,2);if(window.webkit?.messageHandlers?.exportReport){window.webkit.messageHandlers.exportReport.postMessage(json);return;}const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='LauGIS-'+r.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};d.append(title,p,btn);el.append(d);}
}
if(window.webkit?.messageHandlers?.capture){$('native').hidden=false;$('native').onclick=()=>window.webkit.messageHandlers.capture.postMessage('start');$('sourceHelp').textContent='Recorré el acopio con el LiDAR del iPhone. Al terminar, marcá el contorno y el piso para obtener los m³.';}
window.acceptNativeScan=(xyz)=>{try{loadCloud(Volume.parse(new TextEncoder().encode(xyz).buffer,'LiDAR.xyz'),'LiDAR iPhone.xyz');$('editor').scrollIntoView();}catch(e){$('loading').textContent=e.message;}};
if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{$('install').querySelector('span').textContent='Lista para abrir sin conexión en este navegador.';}).catch(()=>{});
window.addEventListener('hashchange',page);window.addEventListener('resize',()=>{draw();wire();});page();
