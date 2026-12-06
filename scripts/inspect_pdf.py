"""Validación de la prueba de fase 0. No interviene en la generación PDF."""
from pathlib import Path
import hashlib
import json
import re
import pdfplumber
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output' / 'pdf'
REFERENCE_HASH = 'f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c'
checks = []

def check(name, condition):
    checks.append({'check': name, 'passed': bool(condition)})

reader = PdfReader(OUT / 'prueba-academica.pdf')
texts = [p.extract_text() for p in reader.pages]
joined = '\n'.join(texts)
check('Referencia original intacta', hashlib.sha256((ROOT / 'memoria_borrador.pdf').read_bytes()).hexdigest() == REFERENCE_HASH)
check('A4 en todas las páginas', all(abs(float(p.mediabox.width)-595.276) < 1 and abs(float(p.mediabox.height)-841.89) < 1 for p in reader.pages))
check('Ninguna página vacía', all(len(t.strip()) > 100 for t in texts))
check('Portada independiente y sin número', 'pág.' not in texts[0] and '1. Objetivo' not in texts[0])
check('Numeración del contenido desde 1', all(f'pág. {i}' in t for i, t in enumerate(texts[1:], 1)))
check('Texto seleccionable con caracteres españoles', all(s in joined for s in ['á, é, í, ó, ú, ü, ñ', '¿por qué?', '¡atención!', 'FIN-DE-PRUEBA']))
check('90 registros sin pérdidas ni duplicados', sorted(re.findall(r'REG-\d{3}', joined)) == [f'REG-{i:03d}' for i in range(1, 91)])
check('Cabecera repetida en cada página de la tabla larga', all('Descripción de la muestra' in t and 'Valor (u.)' in t for t in texts if re.search(r'REG-\d{3}', t)))
check('Tabla ancha completa con título y cinco filas', any('3. Tabla ancha' in t and '1,12' in t and '5,12' in t for t in texts))
check('Doce columnas de la tabla ancha', all(f'C{i}' in joined for i in range(1, 13)))
check('Salto explícito respetado', '5. Comprobaciones finales' in texts[-1] and '4.1. Código' not in texts[-1])
check('Figura y pie permanecen juntos', any('Figura 1.' in t and len(p.images) > 0 for t,p in zip(texts, reader.pages)))
check('Gráfica y pie permanecen juntos', any('Magnitud' in t and 'Figura 2.' in t for t in texts))
check('Bloque de código conservado', 'const presentes = valores.filter' in joined)
check('Un único mapa de bits; páginas y gráfica no rasterizadas', sum(len(p.images) for p in reader.pages) == 1)
links = []
for p in reader.pages:
    for annotation in p.get('/Annots', []):
        action = annotation.get_object().get('/A', {})
        if action.get('/URI'):
            links.append(str(action['/URI']))
check('Enlace funcional en PDF', 'https://pagedjs.org/en/documentation/' in links)
fonts = set()
embedded = []
for p in reader.pages:
    for font_ref in p['/Resources'].get_object().get('/Font', {}).get_object().values():
        font = font_ref.get_object()
        fonts.add(str(font.get('/BaseFont')))
        descendants = font.get('/DescendantFonts', [font])
        for descendant in descendants:
            descriptor = descendant.get_object().get('/FontDescriptor')
            embedded.append(bool(descriptor and any(k in descriptor.get_object() for k in ['/FontFile', '/FontFile2', '/FontFile3'])))
check('Fuentes incrustadas', all(embedded) and bool(embedded))
check('Libertinus conservada', any('Libertinus' in f for f in fonts))
page_metrics = []
with pdfplumber.open(OUT / 'prueba-academica.pdf') as pdf:
    for i,p in enumerate(pdf.pages):
        bounds = [round(min(c['x0'] for c in p.chars),2), round(min(c['top'] for c in p.chars),2), round(max(c['x1'] for c in p.chars),2), round(max(c['bottom'] for c in p.chars),2)]
        check(f'Página {i+1}: glifos dentro del papel', all(c['x0'] >= -1 and c['x1'] <= p.width+1 and c['top'] >= -1 and c['bottom'] <= p.height+1 for c in p.chars))
        if i > 0:
            # Headers and footers occupy the margin; content must remain above footer.
            body = [c for c in p.chars if 90 < c['top'] < 770]
            check(f'Página {i+1}: cuerpo sin invadir pie', all(c['bottom'] <= 779 for c in body))
        page_metrics.append({'page': i+1, 'boundsPt': bounds, 'images': len(p.images), 'textCharacters': len(texts[i])})
        if 'REG-' in texts[i]:
            words = p.extract_words()
            for word in words:
                if re.fullmatch(r'REG-\d{3}', word['text']):
                    n = int(word['text'][4:])
                    value = f'{n*2},50'
                    same_row = [w for w in words if abs(w['top'] - word['top']) < 2]
                    check(f'Registro {n}: valor y etiqueta en la misma fila', any(w['text'] == value for w in same_row))
check('Todas las comprobaciones DOM sin red', json.loads((OUT / 'validacion-dom.json').read_text())['networkAttempts'] == [])
report = {'pages': len(texts), 'fonts': sorted(fonts), 'links': links, 'checks': checks, 'metrics': page_metrics, 'visualReviewRequired': True}
(OUT / 'validacion-pdf.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
failures = [c['check'] for c in checks if not c['passed']]
print(f'{len(checks)-len(failures)}/{len(checks)} comprobaciones correctas; {len(texts)} páginas.')
if failures:
    raise SystemExit('\n'.join(failures))
