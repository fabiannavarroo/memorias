"""Comprueba los documentos académicos descargados desde la interfaz, sin tocar la referencia."""
from pathlib import Path
import re,json
import pdfplumber
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1]
checks=[]
def check(name,passed):checks.append({'name':name,'passed':bool(passed)})
for style in ['academica-clasica','tecnica-minimalista','academica-moderna']:
 path=ROOT/f'output/pdf/fase-4-{style}.pdf'
 with pdfplumber.open(path) as pdf:
  full='\n'.join(page.extract_text() or '' for page in pdf.pages)
  check(f'{style}: varias páginas de tabla y figuras',len(pdf.pages)>=6)
  check(f'{style}: marcador final intacto',full.count('FIN-FASE-4')==1)
  check(f'{style}: título tabla una vez',full.count('Tabla de mediciones ficticias')==1)
  check(f'{style}: fórmula de celda es texto',full.count('=SUMA(A1:A2)')==1)
  check(f'{style}: fórmula en línea', 'Fórmula en línea:' in full)
  check(f'{style}: fórmula integral', any('KaTeX' in c['fontname'] for page in pdf.pages for c in page.chars))
  check(f'{style}: imagen incorporada',sum(len(p.images) for p in pdf.pages)==1)
  check(f'{style}: pie de imagen',re.sub(r'\s+', ' ', full).count('Imagen ficticia de ensayo')==1)
  check(f'{style}: tres pies de gráfica',full.count('Gráfica con datos demostrativos')==3)
  for chart in ['line','bar','scatter']:
   check(f'{style}: gráfica {chart}',full.count(f'Ensayo ficticio · {chart}')==1)
  for row in range(1,86):check(f'{style}: fila {row} exactamente una vez',len(re.findall(rf'REG-{row:03}\b',full))==1)
  check(f'{style}: gráficas vectoriales',sum(len(p.curves) for p in pdf.pages)>=20)
  for i,page in enumerate(pdf.pages):
   text=page.extract_text() or ''
   check(f'{style} p{i+1}: A4',abs(page.width-595.28)<1 and abs(page.height-841.89)<1)
   check(f'{style} p{i+1}: glifos dentro del papel',all(c['x0']>=-1 and c['x1']<=page.width+1 and c['top']>=-1 and c['bottom']<=page.height+1 for c in page.chars))
   if 'REG-' in text:
    check(f'{style} p{i+1}: encabezado repetido',all(h in text for h in ['Código','Valor','Observación']))
    # Table rows may wrap but cannot enter the running header/footer.
    table_chars=[c for c in page.chars if c['top']>65 and c['top']<page.height-60]
    check(f'{style} p{i+1}: área de tabla legible',len(table_chars)>10)
   if i>0:check(f'{style} p{i+1}: número de página',f'pág. {i}' in text)
  # The intentionally empty value for REG-003 must not turn into zero.
  words=[w for p in pdf.pages for w in p.extract_words()]
  empty=[w for w in words if w['text']=='REG-003'];check(f'{style}: fila con ausencia conservada',len(empty)==1)
 reader=PdfReader(path)
 for i,page in enumerate(reader.pages):
  for name,ref in page['/Resources'].get('/Font',{}).items():
   font=ref.get_object()
   for sub in font.get('/DescendantFonts',[ref]):
    descriptor=sub.get_object().get('/FontDescriptor');check(f'{style} p{i+1}: fuente {name} incrustada',descriptor and any(k in descriptor.get_object() for k in ['/FontFile','/FontFile2','/FontFile3']))
wide=ROOT/'tmp/pdfs/fase-4/tabla-ancha.pdf'
with pdfplumber.open(wide) as pdf:
 full=''.join(''.join((p.extract_text() or '').split()) for p in pdf.pages)
 for r in range(1,16):
  for c in range(1,13):check(f'tabla ancha: celda {r},{c}',full.count(f'W{r:03}C{c:02}')==1)
 for i,page in enumerate(pdf.pages):
  check(f'tabla ancha p{i+1}: A4 horizontal',abs(page.width-841.89)<1 and abs(page.height-595.28)<1)
  check(f'tabla ancha p{i+1}: glifos dentro del papel',all(c['x0']>=-1 and c['x1']<=page.width+1 and c['top']>=-1 and c['bottom']<=page.height+1 for c in page.chars))
report={'passed' :sum(c['passed'] for c in checks),'total':len(checks),'checks':checks}
(ROOT/'output/pdf/validacion-fase-4.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
for c in checks:
 if not c['passed']:print('FALLO:',c['name'])
print(f"{report['passed']}/{report['total']} comprobaciones PDF académicas correctas.")
raise SystemExit(0 if report['passed']==report['total'] else 1)
