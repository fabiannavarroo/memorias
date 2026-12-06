"""Renderiza ejemplos de referencias e índice y prepara mosaicos para revisión visual."""
from pathlib import Path
import subprocess,math
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
TEMP=ROOT/'tmp/pdfs/fase-5/revision';TEMP.mkdir(parents=True,exist_ok=True)
names=['academica-clasica','tecnica-minimalista','academica-moderna','indice-largo']
for name in names:
 for old in TEMP.glob(name+'-*.png'):old.unlink()
 subprocess.run(['pdftoppm','-scale-to','1100','-png',str(ROOT/f'output/pdf/fase-5-{name}.pdf'),str(TEMP/name)],check=True)
 files=sorted(TEMP.glob(name+'-*.png'),key=lambda p:int(p.stem.rsplit('-',1)[1]));canvas=Image.new('RGB',(1400,math.ceil(len(files)/4)*500),'#ddd')
 for i,path in enumerate(files):
  with Image.open(path) as im:im.thumbnail((340,460));canvas.paste(im,((i%4)*350,(i//4)*500))
  ImageDraw.Draw(canvas).text(((i%4)*350+5,(i//4)*500+470),path.stem,fill='black')
 canvas.save(ROOT/f'output/pdf/fase-5-revision-{name}.png');print(name,len(files),'páginas renderizadas')
