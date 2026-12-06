"""Inspección de PDF generados desde la distribución extraída e instalada."""
from pathlib import Path
import json,re
import pdfplumber
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1];checks=[];documents=[]
def check(name,passed):checks.append({'name':name,'passed':bool(passed)})
for name,start,long in [('distribucion',1,False),('distribucion-largo',7,True)]:
 path=ROOT/f'output/pdf/fase-7-{name}.pdf';reader=PdfReader(path);dests={str(k).lstrip('/'):v for k,v in reader.named_destinations.items()}
 with pdfplumber.open(path) as pdf:
  texts=[p.extract_text() or '' for p in pdf.pages];full='\n'.join(texts)
  check(f'{name}: portada sin número','pág.' not in texts[0]);check(f'{name}: índice incluido','Índice de contenidos' in texts[1]);check(f'{name}: citas con localizador','[1, p. 12]' in full);check(f'{name}: referencias cruzadas','referencia a Figura 1, Tabla 1 y apartado 2' in full);check(f'{name}: texto seleccionable',len(full)>1000);check(f'{name}: figuras',all(f'Figura {i}.' in full for i in range(1,6)))
  if long:
   check('largo: más de cien páginas',len(texts)>100);check('largo: final íntegro',full.count('FIN-ESTABILIDAD-6')==1)
   for i in range(1,101):
    for j in range(1,5):check(f'largo: párrafo {i}-{j}',full.count(f'MARCADOR-{i}-{j}.')==1)
   for i in [25,50,75,100]:
    for j in range(1,181):check(f'largo: fila {i}-{j}',len(re.findall(rf'FILA-{i}-{j}(?!\d)',full))==1)
    title_page=next(k for k,t in enumerate(texts) if f'Tabla extensa {i}' in t);check(f'largo: título de tabla {i} unido a primera fila',f'FILA-{i}-1' in texts[title_page])
   check('largo: veinte fichas',all(f'Autor ficticio {i}.' in full for i in range(1,21)))
  else:check('ejemplo: final íntegro',full.count('FIN-FASE-5')==1);check('ejemplo: bibliografía','Alicia Ejemplo. Manual ficticio de ensayo. 2026.' in full)
  groups={};first=reader.get_destination_page_number(dests['mem-block-inicio'])
  for i,page in enumerate(reader.pages):
   for ref in page.get('/Annots',[]):
    a=ref.get_object();dest=a.get('/Dest');action=a.get('/A',{})
    if dest is None and action.get('/S')=='/GoTo':dest=action.get('/D')
    if dest is None:continue
    key=str(dest).lstrip('/');check(f'{name}: destino {key}',key in dests)
    if key in dests and i<first:groups.setdefault((i,key),[]).append(a['/Rect'])
  for (i,key),rects in groups.items():
   top=min(pdf.pages[i].height-float(r[3]) for r in rects);bottom=max(pdf.pages[i].height-float(r[1]) for r in rects);words=[w for w in pdf.pages[i].extract_words() if w['x0']>pdf.pages[i].width*.7 and w['top']>=top-2 and w['bottom']<=bottom+3 and re.fullmatch(r'\d+',w['text'])];target=reader.get_destination_page_number(dests[key]);check(f'{name}: número real del índice {key}',any(w['text']==str(start+target-1) for w in words))
  for i,page in enumerate(pdf.pages):
   check(f'{name} p{i+1}: A4',abs(page.width-595.28)<1 and abs(page.height-841.89)<1);check(f'{name} p{i+1}: glifos dentro del papel',all(c['x0']>=-1 and c['x1']<=page.width+1 and c['top']>=-1 and c['bottom']<=page.height+1 for c in page.chars))
   if i:check(f'{name} p{i+1}: número',f'pág. {start+i-1}' in texts[i])
   if re.search(r'FILA-(?:25|50|75|100)-\d',texts[i]):check(f'{name} p{i+1}: cabecera repetida','Registro Medida Control Descripción' in texts[i])
   for key,ref in reader.pages[i]['/Resources'].get('/Font',{}).items():
    for child in ref.get_object().get('/DescendantFonts',[ref]):
     descriptor=child.get_object().get('/FontDescriptor');check(f'{name} p{i+1}: fuente {key}',descriptor and any(k in descriptor.get_object() for k in ['/FontFile','/FontFile2','/FontFile3']))
  documents.append({'name':name,'pages':len(texts),'tocPages':len(set(i for i,_ in groups))})
report={'passed':sum(c['passed'] for c in checks),'total':len(checks),'documents':documents,'checks':checks};(ROOT/'output/pdf/validacion-fase-7.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
for c in checks:
 if not c['passed']:print('FALLO:',c['name'])
print(documents);print(f"{report['passed']}/{report['total']} comprobaciones de PDF de distribución correctas.");raise SystemExit(0 if report['passed']==report['total'] else 1)
