"""Renderiza y monta el PDF final para revisión visual; requiere Poppler y Pillow."""
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[1]
TEMP = ROOT / 'tmp' / 'pdfs' / 'revision'
TEMP.mkdir(parents=True, exist_ok=True)
# Solo se limpian los PNG que genera este script, nunca el PDF original.
for previous in TEMP.glob('page-*.png'):
    previous.unlink()
subprocess.run(['pdftoppm', '-scale-to', '1200', '-png', str(ROOT / 'output/pdf/prueba-academica.pdf'), str(TEMP / 'page')], check=True)
files = sorted(TEMP.glob('page-*.png'), key=lambda path: int(path.stem.split('-')[-1]))
if not files:
    raise SystemExit('No se generaron páginas para revisar')
canvas = Image.new('RGB', (1250, ((len(files)+3)//4)*465), '#ddd')
for index, file in enumerate(files):
    with Image.open(file) as page:
        page.thumbnail((300,430))
        x, y = (index % 4)*312, (index//4)*465
        canvas.paste(page, (x,y))
        ImageDraw.Draw(canvas).text((x+8,y+435), f'Hoja {index+1}', fill='black')
canvas.save(ROOT / 'output/pdf/revision-paginas.png')
print(f'{len(files)} páginas renderizadas en {TEMP}. Mosaico guardado en output/pdf/revision-paginas.png.')
