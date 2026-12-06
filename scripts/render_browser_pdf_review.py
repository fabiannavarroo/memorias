"""Renderiza todos los PDF web y mosaicos para inspección visual."""
from pathlib import Path
import subprocess,math
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1];temp=ROOT/'tmp/pdfs/pdf-web';temp.mkdir(parents=True,exist_ok=True)
for name in ['academica-clasica','tecnica-minimalista','academica-moderna','horizontal','largo','estilos']:
 source=ROOT/f'output/pdf/pdf-web-{name}.pdf'
 for old in temp.glob(name+'-*.png'):old.unlink()
 subprocess.run(['pdftoppm','-scale-to','500','-png',str(source),str(temp/name)],check=True)
 files=sorted(temp.glob(name+'-*.png'),key=lambda p:int(p.stem.rsplit('-',1)[1]))
 for start in range(0,len(files),36):
  batch=files[start:start+36];canvas=Image.new('RGB',(1260,math.ceil(len(batch)/6)*310),'#ddd')
  for i,path in enumerate(batch):
   with Image.open(path) as im:im.thumbnail((200,280));canvas.paste(im,((i%6)*210,(i//6)*310))
   ImageDraw.Draw(canvas).text(((i%6)*210+5,(i//6)*310+285),str(start+i+1),fill='black')
  canvas.save(ROOT/f'output/pdf/pdf-web-revision-{name}-{start//36+1}.png')
 for number in ([1,2,3,len(files)] if name!='largo' else [2,5,34,35,len(files)]):
  subprocess.run(['pdftoppm','-f',str(number),'-l',str(number),'-scale-to','1400','-singlefile','-png',str(source),str(temp/f'detalle-{name}-{number}')],check=True)
 print(name,len(files),'páginas renderizadas')
