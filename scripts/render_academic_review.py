"""Renderiza todos los ejemplos académicos y prepara su mosaico para revisión visual."""
from pathlib import Path
import subprocess,math
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
TEMP=ROOT/'tmp/pdfs/fase-4';TEMP.mkdir(parents=True,exist_ok=True)
files=[]
for name in ['academica-clasica','tecnica-minimalista','academica-moderna']:
 for old in TEMP.glob(name+'-*.png'):old.unlink()
 subprocess.run(['pdftoppm','-scale-to','1200','-png',str(ROOT/f'output/pdf/fase-4-{name}.pdf'),str(TEMP/name)],check=True)
 files += sorted(TEMP.glob(name+'-*.png'),key=lambda p:int(p.stem.rsplit('-',1)[1]))
canvas=Image.new('RGB',(1400,math.ceil(len(files)/4)*520),'#ddd')
for i,path in enumerate(files):
 with Image.open(path) as im:im.thumbnail((340,480));canvas.paste(im,((i%4)*350,(i//4)*520))
 ImageDraw.Draw(canvas).text(((i%4)*350+5,(i//4)*520+490),path.stem,fill='black')
canvas.save(ROOT/'output/pdf/fase-4-revision.png');print(f'{len(files)} páginas renderizadas.')
