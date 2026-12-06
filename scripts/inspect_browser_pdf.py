"""Validación independiente de PDF creados enteramente en el navegador."""
from pathlib import Path
import json,re
import pdfplumber
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1];checks=[];documents=[]
def check(name,passed):checks.append({'name':name,'passed':bool(passed)})
cases=[('academica-clasica',7,False),('tecnica-minimalista',7,False),('academica-moderna',7,False),('horizontal',3,True),('largo',7,False),('estilos',1,False)]
for name,start,horizontal in cases:
 reader=PdfReader(ROOT/f'output/pdf/pdf-web-{name}.pdf');dests=reader.named_destinations
 with pdfplumber.open(ROOT/f'output/pdf/pdf-web-{name}.pdf') as pdf:
  texts=[p.extract_text() or '' for p in pdf.pages];full='\n'.join(texts)
  check(f'{name}: portada sin número','pág.' not in texts[0]);check(f'{name}: texto seleccionable',len(full)>500)
  if name!='horizontal':
   check(f'{name}: índice incluido','Índice de contenidos' in texts[1]);check(f'{name}: bibliografía',('Autor ficticio 20.' if name=='largo' else 'Bruno Demostración.') in full);check(f'{name}: cita y referencias','[1, p. 12]' in full and 'Figura 1, Tabla 1 y apartado 2' in full);check(f'{name}: cinco figuras',all(f'Figura {i}.' in full for i in range(1,6)))
   groups={};first=reader.get_destination_page_number(dests['mem-block-inicio'])
   for i,page in enumerate(reader.pages):
    for ref in page.get('/Annots',[]):
     a=ref.get_object();action=a.get('/A',{});dest=a.get('/Dest')
     if dest is None and action.get('/S')=='/GoTo':dest=action.get('/D')
     if dest is None:continue
     key=str(dest).lstrip('/');check(f'{name}: destino {key}',key in dests)
     if key in dests and i<first:groups.setdefault((i,key),[]).append(a['/Rect'])
   for (i,key),rects in groups.items():
    top=min(pdf.pages[i].height-float(r[3]) for r in rects);bottom=max(pdf.pages[i].height-float(r[1]) for r in rects);words=[w for w in pdf.pages[i].extract_words() if w['x0']>pdf.pages[i].width*.7 and w['top']>=top-2 and w['bottom']<=bottom+3 and re.fullmatch(r'\d+',w['text'])];target=reader.get_destination_page_number(dests[key]);check(f'{name}: página real del índice {key}',any(w['text']==str(start+target-1) for w in words))
  else:
   for i in range(1,86):check(f'horizontal: registro {i}',len(re.findall(rf'REG-{i:03d}(?!\d)',full))==1)
  if name=='largo':
   check('largo: más de cien páginas',len(texts)>100);check('largo: final completo',full.count('FIN-ESTABILIDAD-6')==1)
   for i in range(1,101):
    for j in range(1,5):check(f'largo: párrafo {i}-{j}',full.count(f'MARCADOR-{i}-{j}.')==1)
   for i in [25,50,75,100]:
    for j in range(1,181):check(f'largo: fila {i}-{j}',len(re.findall(rf'FILA-{i}-{j}(?!\d)',full))==1)
    title_page=next(k for k,t in enumerate(texts) if f'Tabla extensa {i}' in t);check(f'largo: título de tabla {i} con primera fila',f'FILA-{i}-1' in texts[title_page])
  if name=='estilos':check('estilos: texto tras fórmula completo','después de la expresión' in full);check('estilos: título a 26 puntos',any(abs(c['size']-26)<.1 for p in pdf.pages[1:] for c in p.chars));check('estilos: logo incluido',bool(pdf.pages[0].images))
  curves=0
  for i,page in enumerate(pdf.pages):
   check(f'{name} p{i+1}: A4',abs(page.width-(841.89 if horizontal else 595.28))<1 and abs(page.height-(595.28 if horizontal else 841.89))<1);check(f'{name} p{i+1}: caracteres dentro del papel',all(c['x0']>=-1 and c['x1']<=page.width+1 and c['top']>=-1 and c['bottom']<=page.height+1 for c in page.chars))
   if i:
    check(f'{name} p{i+1}: número correlativo',f'pág. {start+i-1}' in texts[i]);check(f'{name} p{i+1}: cabecera',('Ensayo de estilos' if name=='estilos' else 'Memoria académica') in texts[i])
   if re.search(r'FILA-(?:25|50|75|100)-\d',texts[i]):check(f'{name} p{i+1}: cabecera de tabla repetida','Registro Medida Control Descripción' in texts[i])
   curves+=len(page.curves)
   for key,ref in reader.pages[i]['/Resources'].get('/Font',{}).items():
    for child in ref.get_object().get('/DescendantFonts',[ref]):
     descriptor=child.get_object().get('/FontDescriptor');check(f'{name} p{i+1}: fuente {key} incrustada',descriptor and any(k in descriptor.get_object() for k in ['/FontFile','/FontFile2','/FontFile3']))
  check(f'{name}: fórmulas y gráficas vectoriales',curves>=30);check(f'{name}: imágenes sin convertir páginas o fórmulas en capturas',sum(len(p.images) for p in pdf.pages)==(3 if name=='estilos' else 1 if name=='horizontal' else 2));documents.append({'name':name,'pages':len(texts),'curves':curves})
report={'passed':sum(c['passed'] for c in checks),'total':len(checks),'documents':documents,'checks':checks};(ROOT/'output/pdf/validacion-pdf-web.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
for c in checks:
 if not c['passed']:print('FALLO:',c['name'])
print(documents);print(f"{report['passed']}/{report['total']} comprobaciones PDF web correctas.");raise SystemExit(0 if report['passed']==report['total'] else 1)
