"""Verifica el PDF descargado por el flujo real de interfaz → servicio local."""
from pathlib import Path
import hashlib
import json
import re
import pdfplumber
from pypdf import PdfReader
ROOT = Path(__file__).resolve().parents[1]
path = ROOT / 'output/pdf/fase-1-flujo.pdf'
reader = PdfReader(path)
texts = [p.extract_text() for p in reader.pages]
joined = '\n'.join(texts)
checks = []
def check(label, value):
    checks.append({'check': label, 'passed': bool(value)})
check('PDF con varias páginas reales', len(texts) >= 3)
check('Portada con título y datos introducidos en la interfaz', all(s in texts[0] for s in ['Memoria de validación', 'Institución ficticia', 'Alex Ejemplo', 'Escuela ficticia']))
check('Portada sin número', 'pág.' not in texts[0])
check('Contenido numerado desde 1', all(f'pág. {i}' in t for i,t in enumerate(texts[1:], 1)))
check('Título estructurado conservado en el cuerpo', any('Introducción de la memoria' in t for t in texts[1:]))
check('18 párrafos completos, sin pérdidas ni duplicados', sorted(int(n) for n in re.findall(r'Párrafo\s+(\d+)\.', joined)) == list(range(1,19)))
check('Marcador final conservado', 'FIN-DE-MEMORIA-FASE-1' in texts[-1])
check('Texto seleccionable y caracteres españoles', all(s in joined for s in ['á, é, í, ó, ú, ü, ñ', 'contenido seleccionable']))
check('No hay contenido del laboratorio de fase 0 en documentos reales', not any(s in joined for s in ['DEMO', 'Documento de prueba', 'Documentación pública de Paged']))
check('Documento no rasterizado', sum(len(p.images) for p in reader.pages) == 0)
check('Sin JavaScript en el PDF', '/JavaScript' not in str(reader.trailer['/Root'].get('/Names', {})))
fonts = set()
for page in reader.pages:
    check('Página A4', abs(float(page.mediabox.width)-595.276)<1 and abs(float(page.mediabox.height)-841.89)<1)
    for ref in page['/Resources'].get_object().get('/Font', {}).get_object().values():
        font=ref.get_object();fonts.add(str(font.get('/BaseFont')))
        for subfont in font.get('/DescendantFonts', [font]):
            descriptor=subfont.get_object().get('/FontDescriptor')
            check('Fuente incrustada', descriptor and any(k in descriptor.get_object() for k in ['/FontFile', '/FontFile2', '/FontFile3']))
check('Libertinus Serif incrustada', any('Libertinus' in f for f in fonts))
with pdfplumber.open(path) as pdf:
    for i,page in enumerate(pdf.pages):
        check(f'Página {i+1}: texto dentro del papel', all(c['x0']>=-1 and c['x1']<=page.width+1 and c['top']>=-1 and c['bottom']<=page.height+1 for c in page.chars))
        if i:
            check(f'Página {i+1}: cabecera presente', 'Memoria académica' in texts[i])
            body=[c for c in page.chars if 70 < c['top'] < 780]
            check(f'Página {i+1}: sin invadir el pie', all(c['bottom'] < 785 for c in body))
check('Referencia original intacta', hashlib.sha256((ROOT/'memoria_borrador.pdf').read_bytes()).hexdigest()=='f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c')
report={'source':'Descarga real del navegador con conexiones externas bloqueadas','pages':len(texts),'fonts':sorted(fonts),'checks':checks,'visualReviewRequired':True}
(ROOT/'output/pdf/validacion-fase-1.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
failed=[c['check'] for c in checks if not c['passed']]
print(f'{len(checks)-len(failed)}/{len(checks)} comprobaciones correctas; {len(texts)} páginas.')
if failed: raise SystemExit('\n'.join(failed))
