"""Verifica las exportaciones personalizadas reales descargadas desde la interfaz."""
from pathlib import Path
import json
import re
import pdfplumber
ROOT = Path(__file__).resolve().parents[1]
checks = []
def check(name, passed):
    checks.append({'name': name, 'passed': bool(passed)})

cases = [
    ('personalizada-vertical', False, 7, True, 'center'),
    ('personalizada-horizontal', True, 3, False, 'left'),
    ('sin-cabeceras', True, None, False, 'none'),
]
for name, landscape, start, unnumbered, position in cases:
    with pdfplumber.open(ROOT / f'output/pdf/fase-3-{name}.pdf') as pdf:
        full = '\n'.join(page.extract_text() or '' for page in pdf.pages)
        check(f'{name}: portada y contenido de varias páginas', len(pdf.pages) >= 3)
        check(f'{name}: título', full.count('Memoria ficticia · estilos') == 1)
        check(f'{name}: marcador final intacto', full.count('FIN-FASE-2.') == 1)
        for n in range(1,11):
            check(f'{name}: párrafo {n} una sola vez', len(re.findall(rf'Párrafo {n}\.', full)) == 1)
        for i,page in enumerate(pdf.pages):
            text = page.extract_text() or ''
            check(f'{name} p{i+1}: A4 orientación', abs(page.width-(841.89 if landscape else 595.28))<1 and abs(page.height-(595.28 if landscape else 841.89))<1)
            check(f'{name} p{i+1}: glifos dentro del papel', all(c['x0'] >= -1 and c['x1'] <= page.width+1 and c['top'] >= -1 and c['bottom'] <= page.height+1 for c in page.chars))
            nums = [w for w in page.extract_words() if w['text']=='pág.']
            if start is None or (i==0 and unnumbered):
                check(f'{name} p{i+1}: sin número', len(nums)==0)
            else:
                expected = start+i-(1 if unnumbered else 0)
                check(f'{name} p{i+1}: número {expected}', f'pág. {expected}' in text)
                if nums:
                    x=(nums[0]['x0']+nums[0]['x1'])/2
                    check(f'{name} p{i+1}: posición {position}', (page.width*.4<x<page.width*.6) if position=='center' else x<page.width*.2)
            check(f'{name} p{i+1}: cabecera correcta', ('INFORME FICTICIO' in text and 'ESTILO PROPIO' in text) == (i>0 and start is not None))
            check(f'{name} p{i+1}: pie correcto', ('PIE DEMOSTRATIVO' in text) == (i>0 and start is not None))
            fonts = {c['fontname'] for c in page.chars}
            if i>0:
                check(f'{name} p{i+1}: cuerpo Source Sans incrustado', any('SourceSans3' in f for f in fonts))
                # Márgenes laterales solicitados: 30 y 20 mm. Running headers use the same area.
                check(f'{name} p{i+1}: márgenes laterales', all(c['x0']>=30*72/25.4-1 and c['x1']<=page.width-20*72/25.4+1 for c in page.chars))
                check(f'{name} p{i+1}: texto a 12 pt', any('SourceSans3' in c['fontname'] and abs(c['size']-12)<.2 for c in page.chars))
        check(f'{name}: títulos granate', any(c.get('non_stroking_color') and tuple(round(float(v),2) for v in c['non_stroking_color'])==(0.45,0.16,0.24) for page in pdf.pages for c in page.chars if isinstance(c.get('non_stroking_color'),(tuple,list)) and len(c['non_stroking_color'])==3))

report={'checks':checks,'passed':sum(c['passed'] for c in checks),'total':len(checks)}
(ROOT/'output/pdf/validacion-fase-3.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
for c in checks:
    if not c['passed']: print('FALLO:',c['name'])
print(f"{report['passed']}/{report['total']} comprobaciones PDF personalizadas correctas.")
raise SystemExit(0 if report['passed']==report['total'] else 1)
