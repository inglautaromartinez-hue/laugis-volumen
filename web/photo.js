'use strict';
(()=>{
 const G=PhotoGeometry, id=s=>document.getElementById(s), photos=[],rim=[],tops=[],events=[];
 const notice=t=>id('photoNotice').textContent=t, problem=t=>id('photoError').textContent=t;
 let manual=null;
 let stream=null,busy=false,mode='rim',pending=null,result=null,working=false,generation=0;
 const current=()=>Number(id('activeView').value||0);
 function stop(){generation++;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;id('live').hidden=true;id('live').querySelector('video').srcObject=null;}
 function leave(){if(location.hash!=='#fotos')stop();}
 window.addEventListener('hashchange',leave);window.addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 id('photoStart').onclick=()=>go('fotos');
 const side=()=>{const v=id('side').valueAsNumber/100;if(!(v>=.001&&v<=20))throw Error('Primero ingresá el lado medido, en centímetros.');return v;};
 id('openCamera').onclick=async()=>{
  if(working||stream)return;const ticket=++generation;working=true;let incoming;
  try{side();if(!navigator.mediaDevices?.getUserMedia)throw Error('Cámara en vivo no disponible. Tocá «Sacar o elegir foto» y elegí tomar una foto.');
   incoming=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
   if(ticket!==generation||document.hidden||location.hash!=='#fotos'){incoming.getTracks().forEach(t=>t.stop());return;}
   stream=incoming;const v=id('live').querySelector('video');v.srcObject=stream;id('live').hidden=false;await v.play();
   notice('Incluí el acopio y la marca completa en el encuadre.');
  }catch(e){stop();notice(e.name==='NotAllowedError'?'Permiso de cámara denegado. Habilitalo en Safari o tocá «Sacar o elegir foto».':e.message);}
  finally{working=false;}
 };
 id('stopCam').onclick=stop;
 function addView(img,w,h){
  if(manual)throw Error('Terminá de marcar las esquinas de la foto actual.');
  if(photos.length>=6)throw Error('Ya hay seis fotos en esta medición.');
  const length=side(),c=document.createElement('canvas'),s=Math.min(1,1100/Math.max(w,h));c.width=Math.round(w*s);c.height=Math.round(h*s);
  if(c.width<100||c.height<100)throw Error('La foto tiene muy poca resolución.');
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);
  const captured={src:c.toDataURL('image/jpeg',.9),w:c.width,h:c.height};
  if(id('refType').value==='manual'){
   manual={...captured,corners:[]};id('manualPanel').hidden=false;id('side').disabled=id('refType').disabled=true;id('refImage').src=captured.src;renderCorners();id('manualPanel').scrollIntoView();notice('Foto tomada. Marcá sus cuatro esquinas de referencia.');return;
  }
  const detected=new AR.Detector().detect(ctx.getImageData(0,0,c.width,c.height)).filter(m=>m.id===23);
  if(detected.length!==1)throw Error('Se necesita una marca LauGIS completa y nítida. Acercate o ampliá la impresión. Debe haber una sola marca visible.');
  accept(captured,detected[0].corners,length);
 }
 function renderCorners(){
  const svg=id('refOverlay');svg.setAttribute('viewBox','0 0 '+manual.w+' '+manual.h);svg.replaceChildren();
  for(const [i,p] of manual.corners.entries()){
   const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');circle.setAttribute('cx',p.x);circle.setAttribute('cy',p.y);circle.setAttribute('r',6);circle.setAttribute('fill','#ffbf65');svg.append(circle);
  }
  const letter='ABCD'[manual.corners.length];id('cornerHint').textContent=letter?'Tocá la esquina '+letter+'. Empezá siempre en la misma A física y seguí en sentido horario en la foto.':'Revisá las esquinas y deshacé la última o repetí la foto.';
 }
 function discardManual(){manual=null;id('manualPanel').hidden=true;id('refImage').removeAttribute('src');id('side').disabled=id('refType').disabled=photos.length>0;}
 id('discardView').onclick=()=>{discardManual();notice('Foto descartada.');};
 id('undoCorner').onclick=()=>{if(manual){manual.corners.pop();renderCorners();}};
 id('refPicture').onclick=e=>{
  if(!manual||manual.corners.length>=4)return;
  const r=id('refImage').getBoundingClientRect();manual.corners.push({x:(e.clientX-r.left)*manual.w/r.width,y:(e.clientY-r.top)*manual.h/r.height});renderCorners();
  if(manual.corners.length===4){try{accept(manual,manual.corners,side());discardManual();}catch(err){id('cornerHint').textContent=err.message+' Deshacé una esquina o repetí la foto.';}}
 };
 id('refType').onchange=()=>{const auto=id('refType').value==='auto';id('printTag').hidden=!auto;id('refHelp').textContent=auto?'Imprimí la marca y medí el lado negro exterior. LauGIS reconoce las esquinas.':'Identificá la esquina A del objeto para reconocerla en todas las fotos.';};
 function accept(captured,corners,length){
  const cam=G.camera(corners,captured.w,captured.h,length);
  const index=photos.length;photos.push({cam,corners,w:captured.w,h:captured.h,src:captured.src});
  id('activeView').add(new Option('Foto '+(index+1),String(index)));id('activeView').value=String(index);
  id('side').disabled=id('refType').disabled=true;id('photoEdit').hidden=false;notice('Foto '+(index+1)+' aceptada. '+(index===0?'Movete hacia un costado y tomá otra foto con la misma marca.':'La marca quedó registrada.'));
  render();
 }
 id('shutter').onclick=()=>{if(busy)return;busy=true;try{const v=id('live').querySelector('video');addView(v,v.videoWidth,v.videoHeight);stop();}catch(e){notice(e.message);}finally{busy=false;}};
 id('photoFile').onchange=async e=>{
  const input=e.target,f=input.files[0];if(!f||busy)return;busy=true;const url=URL.createObjectURL(f);stop();
  try{side();const img=new Image();img.src=url;await img.decode();addView(img,img.naturalWidth,img.naturalHeight);}
  catch(err){notice(err.name==='EncodingError'?'Imagen ilegible. Probá con la cámara de LauGIS o con una foto JPEG.':err.message);}
  finally{URL.revokeObjectURL(url);input.value='';busy=false;}
 };
 function invalidate(){result=null;id('photoResult').hidden=true;problem('');}
 function markSvg(name,attrs,text=''){
  const node=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);node.textContent=text;id('overlay').append(node);
 }
 function render(){
  const idx=current(),view=photos[idx];if(!view)return;
  id('still').src=view.src;const svg=id('overlay');svg.setAttribute('viewBox','0 0 '+view.w+' '+view.h);svg.replaceChildren();
  markSvg('polygon',{points:view.corners.map(p=>p.x+','+p.y).join(' '),fill:'none',stroke:'#41efce','stroke-width':3});
  function label(p,t,color){markSvg('circle',{cx:p[0],cy:p[1],r:5,fill:color,stroke:'#223','stroke-width':2});markSvg('text',{x:p[0]+6,y:p[1]-6,fill:color,stroke:'#132727','stroke-width':3,'paint-order':'stroke','font-size':19},t);}
  const project=p=>{try{return view.cam.project(p);}catch{return null;}};
  const feet=rim.map(m=>project(m.pt));if(feet.every(Boolean)&&feet.length>1)markSvg('polygon',{points:feet.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#ffbf65','stroke-width':2});
  feet.forEach((p,i)=>{if(p)label(p,'P'+(i+1),'#ffbf65');});
  if(result)for(const triangle of result.triangles){const pixels=triangle.map(project);if(pixels.every(Boolean))markSvg('polygon',{points:pixels.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#c4ead6','stroke-width':1});}
  tops.forEach((m,i)=>{const p=project(m.pt);if(p)label(p,'S'+(i+1),'#72ffd3');});if(pending?.view===idx)label(pending.p,'•','#fff');
  id('rimMode').setAttribute('aria-pressed',mode==='rim');id('surfaceMode').setAttribute('aria-pressed',mode==='surface');id('cancelPair').hidden=!pending;
  id('photoHint').textContent=mode==='rim'?'Tocá el contacto material–piso en orden alrededor de la pila. Podés cambiar de foto para ver otro lado.':pending?'Elegí otra foto y tocá exactamente el mismo detalle que marcaste en la foto '+(pending.view+1)+'.':'Tocá primero la cresta. Repetí el proceso con puntos donde cambie la pendiente.';
  id('photoStats').textContent=photos.length+' fotos · '+rim.length+' puntos de pie · '+tops.length+' puntos elevados';
 }
 id('activeView').onchange=render;
 function setMode(m){if(m!==mode)pending=null;mode=m;render();}
 id('rimMode').onclick=()=>setMode('rim');id('surfaceMode').onclick=()=>setMode('surface');
 id('cancelPair').onclick=()=>{pending=null;problem('');render();};
 id('picture').onclick=e=>{
  const idx=current(),v=photos[idx],r=id('still').getBoundingClientRect(),p=[(e.clientX-r.left)*v.w/r.width,(e.clientY-r.top)*v.h/r.height];problem('');
  try{
   if(mode==='rim'){if(rim.length>=128)throw Error('Máximo de 128 puntos de pie.');const pt=G.onFloor(v.cam,p);pt[2]=0;rim.push({view:idx,p,pt});events.push(rim);}
   else if(!pending){if(photos.length<2)throw Error('Tomá una segunda foto antes de marcar la superficie.');if(tops.length>=128)throw Error('Máximo de 128 puntos elevados.');pending={view:idx,p};id('activeView').value=String((idx+1)%photos.length);invalidate();render();return;}
   else {if(idx===pending.view)throw Error('Elegí otra vista para triangular la altura.');
    const tri=G.triangulate(photos[pending.view].cam,pending.p,v.cam,p,Math.max(v.w,v.h));tops.push({...tri,observations:[pending,{view:idx,p}]});events.push(tops);pending=null;
   }
   invalidate();render();
  }catch(err){problem(err.message);}
 };
 id('undoPhoto').onclick=()=>{if(pending)pending=null;else events.pop()?.pop();invalidate();render();};
 id('photoCalc').onclick=()=>{invalidate();try{
  if(pending)throw Error('Completá el par pendiente o cancelalo.');
  result=G.mesh(rim.map(r=>r.pt),tops.map(t=>t.pt));id('photoResult').hidden=false;
  id('photoValue').textContent=num(result.volume)+' m³';
  id('photoDetails').textContent='Modelo por fotos · '+num(result.area)+' m² de base · '+result.triangles.length+' caras · '+tops.length+' alturas trianguladas.';
  render();
 }catch(e){problem(e.message);}};
 id('photoSave').onclick=()=>{if(!result)return;
  try{const rows=records();rows.unshift({id:Date.now(),fecha:new Date().toISOString(),nombre:id('photoName').value.trim()||'Acopio por fotos',fotogrametria:true,referencia:id('refType').value,metodo:'Fotogrametría manual con referencia cuadrada; piso horizontal de referencia; integración de caras planas entre puntos seleccionados.',ladoMarcaM:side(),vistas:photos.map(({corners,w,h,cam})=>({esquinas:corners,ancho:w,alto:h,residuoPx:cam.residual})),pie:rim,superficie:tops,resultado:result});localStorage.setItem(storageKey,JSON.stringify(rows));go('historial');}catch{problem('No se pudo guardar el informe. Revisá el espacio disponible.');}
 };
 id('resetPhoto').onclick=()=>{if((photos.length||stream||manual)&&!confirm('¿Descartar las fotos y marcas de la captura actual? Los informes guardados se conservan.'))return;
  stop();photos.length=rim.length=tops.length=events.length=0;pending=null;mode='rim';discardManual();id('side').disabled=id('refType').disabled=false;id('activeView').replaceChildren();id('still').removeAttribute('src');id('photoEdit').hidden=true;id('photoName').value='Acopio por fotos';invalidate();notice('Lista para otra captura.');};
})();
