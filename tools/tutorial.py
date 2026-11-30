"""Render the LauGIS synthetic field exercise and its synchronized touch targets."""
import math, json, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from functools import lru_cache
root=Path(__file__).resolve().parents[1]/'web'
W,H=640,736;fps=24; duration=41
@lru_cache(None)
def font(n,b=False):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',n)
def ease(t):t=np.clip(t,0,1);return t*t*(3-2*t)
def mix(a,b,t):return a+(b-a)*t
# A six-sided pile with one crest; the fine visual mesh shares its surveyed faces.
rim=np.array([[-2,-1,0],[-.6,-1.65,0],[1.6,-1.25,0],[2.15,.45,0],[.5,1.65,0],[-1.7,1.05,0]])
peak=np.array([-.25,.04,1.85]);tag=np.array([[2.25,-.4,0],[3.05,-.4,0],[3.05,.4,0],[2.25,.4,0]])
area=sum(np.cross(rim[(j+1)%6]-p,peak-p)[2]/2 for j,p in enumerate(rim));vol=area*peak[2]/3
rng=np.random.default_rng(92);faces=[];colors=[];N=13
for k,a in enumerate(rim):
 b=rim[(k+1)%6]; lookup={}
 for i in range(N+1):
  for j in range(N-i+1):
   P=peak+(a-peak)*(i/N)+(b-peak)*(j/N)
   if i and j and i+j<N:P+=rng.normal(0,[.024,.024,.025])
   lookup[i,j]=P
 for i in range(N):
  for j in range(N-i):
   tri=[(i,j),(i+1,j),(i,j+1)]; tris=[tri]
   if i+j<N-1:tris.append([(i+1,j),(i+1,j+1),(i,j+1)])
   for ids in tris:
    vv=np.array([lookup[p] for p in ids]);faces.append(vv)
    normal=np.cross(vv[1]-vv[0],vv[2]-vv[0]);normal/=np.linalg.norm(normal)
    light=np.dot(normal,[-.4,-.3,.78]);colors.append(tuple(np.clip(np.array([172,134,94])*(.88+.37*light)+rng.normal(0,3),0,255).astype(int)))
faces=np.array(faces)
def camera(t):
 angle=-1.25+.43*ease(t/4)+1.45*ease((t-10)/4)-1.45*ease((t-16)/3)+1.45*ease((t-27)/3)+1.9*ease((t-33)/7)
 elevation=.54+.57*ease((t-16)/3)-.57*ease((t-24)/2)+.28*ease((t-34)/6)
 def projection(arr):
  x,y,z=np.asarray(arr).T;u=x*math.cos(angle)+y*math.sin(angle);v=-x*math.sin(angle)+y*math.cos(angle)
  return np.column_stack([307+u*81,417-v*81*math.sin(elevation)-z*81*math.cos(elevation),v*math.cos(elevation)-z*math.sin(elevation)])
 return projection
events=[(4.2,'Escala','Tocá la referencia de 80 cm.',tag.mean(axis=0)),(8,'Foto 1','Tocá el disparador para la primera vista.',None),(14.6,'Foto 2','Capturá desde esta segunda posición.',None)]
for j in range(6):events.append((19.3+j*.88,'Pie del acopio',f'Marcá P{j+1} en el contacto con el piso.',rim[j]))
events += [(26.3,'Cresta · vista 1','Tocá la punta de la pila.',peak),(30.5,'Cresta · vista 2','Reconocé la misma punta desde este lado.',peak),(33,'Volumen','Tocá Calcular para construir las caras.',None)]
def pos(t,p,title):
 if p is None:return (320,561) if title!='Volumen' else (482,560)
 return tuple(camera(t)([p])[0,:2])
steps=[dict(t=t,title=a,hint=b,x=round(pos(t,p,a)[0]/W,5),y=round(pos(t,p,a)[1]/H,5)) for t,a,b,p in events]
(root/'tutorial-steps.js').write_text('const tourSteps='+json.dumps(steps,ensure_ascii=False)+';\n')
def line(d,xy,color,w=2):d.line([tuple(v[:2]) for v in xy],fill=color,width=w)
def txt(d,xy,msg,n=21,fill='#e9f3e8',b=False,anchor=None):d.text(xy,msg,font=font(n,b),fill=fill,anchor=anchor)
def draw(t):
 pr=camera(t);im=Image.new('RGB',(W,H),'#0e282b');d=ImageDraw.Draw(im)
 for k in range(-6,7):
  for arr in [[(k,-6,0),(k,6,0)],[(-6,k,0),(6,k,0)]]:line(d,pr(arr),'#1b3e40')
 tagpx=pr(tag);d.polygon([tuple(q[:2]) for q in tagpx],fill='#e3f0d7')
 for i,j in [(0,0),(1,1),(2,0),(2,2),(0,2)]:
  xy=[[2.25+(i+.25+a)*.8/3,-.4+(j+.25+b)*.8/3,.002] for a,b in [(0,0),(.55,0),(.55,.55),(0,.55)]];d.polygon([tuple(v[:2]) for v in pr(xy)],fill='#18393a')
 pts=pr(faces.reshape(-1,3)).reshape(-1,3,3);order=np.argsort(pts[:,:,2].mean(axis=1))[::-1];xy=pts[:,:,:2].astype(int).reshape(-1,6).tolist()
 for idx in order:d.polygon(xy[idx],fill=colors[idx])
 if t>4.21:
  line(d,list(tagpx)+[tagpx[0]],'#8affcd',2)
 if t>19:
  n=sum(t>e[0]+.07 for e in events[3:9]);coords=pr(rim[:n]) if n else []
  if n>=2:line(d,list(coords)+([coords[0]] if n==6 else []),'#ffd188',3)
  for j,c in enumerate(coords):
   x,y=c[:2];d.ellipse((x-4,y-4,x+4,y+4),fill='#ffcb79');txt(d,(x+5,y-22),'P'+str(j+1),14,'#fff2d5',True)
 if t>26.4:
  x,y=pr([peak])[0,:2];d.ellipse((x-6,y-6,x+6,y+6),fill='#8affcd');txt(d,(x+8,y-22),'S1',16,'#afffe0',True)
 if t>33.12:
  for p in rim:line(d,pr([peak,mix(peak,p,ease((t-33.12)/.9))]),'#9ef9cb',2)
 d.rectangle((0,0,W,125),fill='#102d30');txt(d,(26,18),'LAUGIS   /   PRÁCTICA DE CAMPO',18,'#a8c6ba',True)
 current=next((e for e in events if e[0]+.34>t),None)
 if 10<t<14:title='Cambiá de posición'
 elif 16<t<19:title='Buscá el pie en planta'
 elif 27<t<30:title='Volvé a ubicar la cresta'
 else:title=current[1] if current else 'Modelo calculado'
 txt(d,(24,51),title,36,'#ffffff',True);txt(d,(26,102),'SIMULACIÓN 3D  ·  CÁMARA DEL IPHONE',13,'#a1c0b7')
 if (7<t<10) or (13.5<t<16):
  d.ellipse((288,529,352,593),fill='#eef7ec',outline='#63b399',width=5);d.ellipse((295,536,345,586),outline='#254b45',width=2)
 if 31.4<t<34:d.rounded_rectangle((398,536,563,584),12,fill='#ffc378');txt(d,(481,560),'Calcular m³',20,'#173330',True,'mm')
 if t<33.4:
  target=min(events,key=lambda e:abs(t-e[0]));dt=t-target[0]
  if -.8<dt<.4:
   x,y=pos(t,target[3],target[1]);r=13+6*abs(math.sin(dt*6));d.ellipse((x-r,y-r,x+r,y+r),outline='#fff0c3',width=3)
 else:
  d.rounded_rectangle((26,501,292,595),15,fill='#123c39');txt(d,(44,514),'VOLUMEN ESTIMADO',15,'#a2d4bf',True);txt(d,(43,539),f'{vol:.2f} m³'.replace('.',','),37,'#ffce87',True)
 d.rectangle((0,616,W,H),fill='#153436')
 captions=[(0,'Colocá una referencia cuadrada de lado medido sobre el mismo piso horizontal.'),(5.5,'Tomá la primera foto con la referencia y el acopio completos.'),(9.5,'Caminá hacia un costado. La referencia queda fija mientras cambia la vista.'),(15.5,'Recorré el borde en orden. Cada toque suma un vértice del pie.'),(24.3,'Elegí una cresta que puedas reconocer en dos fotos distintas.'),(27,'En la segunda vista, tocá exactamente el mismo detalle.'),(31.4,'Con el pie y la altura triangulada, calculá el volumen.'),(34,'Revisá las caras. En la medición real podés sumar puntos y guardar el informe.')]
 cap=next(c for a,c in reversed(captions) if t>=a);words=cap.split();lines=['']
 for wd in words:
  test=(lines[-1]+' '+wd).strip()
  if d.textlength(test,font=font(23))>582:lines.append(wd)
  else:lines[-1]=test
 for i,s in enumerate(lines):txt(d,(27,631+i*30),s,23)
 d.rectangle((26,717,614,721),fill='#365451');d.rectangle((26,717,26+588*t/duration,721),fill='#80d5ae')
 return im
proc=subprocess.Popen(['ffmpeg','-loglevel','error','-threads','2','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}','-framerate',str(fps),'-i','-','-c:v','libx264','-threads','2','-preset','veryfast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',str(root/'tutorial.mp4')],stdin=subprocess.PIPE)
for i in range(fps*duration):proc.stdin.write(draw(i/fps).tobytes())
proc.stdin.close();assert proc.wait()==0
draw(21).save(root/'tutorial-portada.jpg',quality=86)
print('Volume',vol)
