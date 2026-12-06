"""Valida las tres exportaciones UI y las seis combinaciones adicionales de fase 2."""
from pathlib import Path
import hashlib,json,re
import pdfplumber
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1]
styles=['academica-clasica','tecnica-minimalista','academica-moderna']
covers=['clasica','minimalista','moderna']
reports=[]
for ti,style in enumerate(styles):
 for ci,cover in enumerate(covers):
  path=ROOT/(f'output/pdf/fase-2-{style}.pdf' if ti==ci else f'tmp/pdfs/fase-2-matrix/{style}-{cover}.pdf')
  reader=PdfReader(path);texts=[p.extract_text() for p in reader.pages];joined='\n'.join(texts);checks=[]
  def check(label,value):checks.append({'check':label,'passed':bool(value)})
  check('Varias páginas reales',len(texts)>=3)
  check('Portada sin número', 'pág.' not in texts[0])
  check('Datos de portada conservados',all(v in texts[0] for v in ['Universidad Carlos III de Madrid','Alex Ejemplo','Escuela de demostración','Grado de ejemplo','Asignatura de prueba','DEMO-204','Grupo de prueba','2026']))
  check('Numeración desde 1',all(f'pág. {i}' in text for i,text in enumerate(texts[1:],1)))
  check('Diez párrafos sin pérdida ni duplicados',sorted(int(n) for n in re.findall(r'Párrafo\s+(\d+)\.',joined))==list(range(1,11)))
  check('Títulos, listas, cita, código y caracteres conservados',all(v in joined for v in ['1. Introducción demostrativa','Un elemento que no puede desaparecer','Cita exclusivamente demostrativa','const ejemplo','Referencia de prueba','á, é, í, ó, ú, ü, ñ']))
  check('Salto explícito y marcador final conservados','2. Comprobación final' in texts[-1] and 'FIN-FASE-2' in texts[-1])
  check('Sin páginas vacías accidentales',all(len(t.strip())>100 for t in texts))
  check('Logo local solo en portada',len(reader.pages[0].images)==1 and all(len(p.images)==0 for p in reader.pages[1:]))
  fonts=set();links=[]
  for p in reader.pages:
   check('Página A4',abs(float(p.mediabox.width)-595.276)<1 and abs(float(p.mediabox.height)-841.89)<1)
   for ref in p['/Resources'].get_object().get('/Font',{}).get_object().values():
    f=ref.get_object();fonts.add(str(f.get('/BaseFont')))
    for sub in f.get('/DescendantFonts',[f]):
     d=sub.get_object().get('/FontDescriptor');check('Fuente incrustada',d and any(k in d.get_object() for k in ['/FontFile','/FontFile2','/FontFile3']))
   for a in p.get('/Annots',[]):
    action=a.get_object().get('/A',{});uri=action.get('/URI')
    if uri:links.append(str(uri))
  check('Enlace conservado','https://example.org/' in links or 'https://example.org' in links)
  check('Fuente de plantilla correcta',any(('SourceSans' if style=='tecnica-minimalista' else 'Libertinus') in f for f in fonts))
  if style=='academica-moderna':check('Títulos sans y cuerpo serif incrustados',any('SourceSans' in f for f in fonts) and any('Libertinus' in f for f in fonts))
  with pdfplumber.open(path) as pdf:
   for i,p in enumerate(pdf.pages):
    check(f'Página {i+1}: glifos dentro del papel',all(c['x0']>=-1 and c['x1']<=p.width+1 and c['top']>=-1 and c['bottom']<=p.height+1 for c in p.chars))
    if i:check(f'Página {i+1}: cabecera y pie','Memoria académica' in texts[i] and 'Alex Ejemplo' in texts[i])
  reports.append({'template':style,'cover':cover,'file':str(path.relative_to(ROOT)),'pages':len(texts),'fonts':sorted(fonts),'checks':checks})
failed=[f"{r['template']}/{r['cover']}: {c['check']}" for r in reports for c in r['checks'] if not c['passed']]
checks=sum(len(r['checks']) for r in reports)
reference_hash=hashlib.sha256((ROOT/'memoria_borrador.pdf').read_bytes()).hexdigest()
if reference_hash!='f20711cf1133179c6b8757c91a0828519440d78db7706f07a010e5b19d77022c':failed.append('La referencia original ha cambiado')
(ROOT/'output/pdf/validacion-fase-2.json').write_text(json.dumps({'referenceSha256':reference_hash,'reports':reports,'visualReviewRequired':True},ensure_ascii=False,indent=2)+'\n')
print(f'{checks-len(failed)}/{checks} comprobaciones PDF correctas; {len(reports)} combinaciones.')
if failed:raise SystemExit('\n'.join(failed))
