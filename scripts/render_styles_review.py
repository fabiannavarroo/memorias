"""Renderiza las exportaciones personalizadas con Poppler y crea un mosaico."""
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[1]
TEMP = ROOT / 'tmp/pdfs/fase-3'
TEMP.mkdir(parents=True, exist_ok=True)
names = ['personalizada-vertical', 'personalizada-horizontal', 'sin-cabeceras']
canvas = Image.new('RGB', (1600, 1410), '#ddd')
count = 0
for row, name in enumerate(names):
    for previous in TEMP.glob(name + '-*.png'):
        previous.unlink()
    subprocess.run(['pdftoppm', '-scale-to', '1100', '-png', str(ROOT / f'output/pdf/fase-3-{name}.pdf'), str(TEMP/name)], check=True)
    files = sorted(TEMP.glob(name + '-*.png'), key=lambda p: int(p.stem.rsplit('-', 1)[1]))
    for col, path in enumerate(files):
        with Image.open(path) as page:
            page.thumbnail((310, 430))
            canvas.paste(page, (col*320, row*470))
        ImageDraw.Draw(canvas).text((col*320+5, row*470+440), f'{name} / {col+1}', fill='black')
        count += 1
canvas.save(ROOT / 'output/pdf/fase-3-revision.png')
print(f'{count} páginas renderizadas y mosaico actualizado.')
