"""Inspección independiente de los dos documentos largos de estabilidad."""
from pathlib import Path
import json,re
import pdfplumber
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1]
checks=[];summary=[]
def check(name,passed):checks.append({'name':name,'passed':bool(passed)})
for style in ['academica-clasica','tecnica-minimalista']:
 path=ROOT/f'output/pdf/fase-6-largo-{style}.pdf';reader=PdfReader(path);dests={str(k).lstrip('/'):v for k,v in reader.named_destinations.items()}
 with pdfplumber.open(path) as pdf:
  texts=[p.extract_text() or '' for p in pdf.pages];full='\n'.join(texts)
  check(f'{style}: más de cien páginas',len(texts)>100)
  check(f'{style}: marcador final intacto',full.count('FIN-ESTABILIDAD-6')==1 and full.count('EDICIÓN-FINAL-PERSISTIDA')==1)
  for i in range(1,101):
   for j in range(1,5):check(f'{style}: párrafo {i}-{j} íntegro',full.count(f'MARCADOR-{i}-{j}.')==1)
  for i in [25,50,75,100]:
   for j in range(1,181):check(f'{style}: fila {i}-{j} íntegra',len(re.findall(rf'FILA-{i}-{j}(?!\d)',full))==1)
  for i in [25,50,75,100]:
   title_page=next(k for k,t in enumerate(texts) if f'Tabla extensa {i}' in t);check(f'{style}: título de tabla {i} unido a su primera fila',f'FILA-{i}-1' in texts[title_page])
  check(f'{style}: veinte fichas',all(f'Autor ficticio {i}.' in full for i in range(1,21)))
  groups={};first=reader.get_destination_page_number(dests['mem-block-inicio'])
  for i,page in enumerate(reader.pages):
   for ref in page.get('/Annots',[]):
    a=ref.get_object();dest=a.get('/Dest');action=a.get('/A',{})
    if dest is None and action.get('/S')=='/GoTo':dest=action.get('/D')
    if dest is None:continue
    key=str(dest).lstrip('/');check(f'{style}: destino {key} válido',key in dests)
    if key in dests and i<first:groups.setdefault((i,key),[]).append(a['/Rect'])
  for (i,key),rects in groups.items():
   top=min(pdf.pages[i].height-float(r[3]) for r in rects);bottom=max(pdf.pages[i].height-float(r[1]) for r in rects)
   words=[w for w in pdf.pages[i].extract_words() if w['x0']>pdf.pages[i].width*.7 and w['top']>=top-2 and w['bottom']<=bottom+3 and re.fullmatch(r'\d+',w['text'])]
   target=reader.get_destination_page_number(dests[key]);check(f'{style}: índice real {key}',any(w['text']==str(6+target) for w in words))
  check(f'{style}: índice de más de tres páginas',len(set(i for i,_ in groups))>=3)
  for i,page in enumerate(pdf.pages):
   check(f'{style} p{i+1}: A4',abs(page.width-595.28)<1 and abs(page.height-841.89)<1)
   check(f'{style} p{i+1}: glifos dentro del papel',all(c['x0']>=-1 and c['x1']<=page.width+1 and c['top']>=-1 and c['bottom']<=page.height+1 for c in page.chars))
   if i:check(f'{style} p{i+1}: número correlativo',f'pág. {6+i}' in texts[i])
   else:check(f'{style}: portada sin número','pág.' not in texts[i])
   if re.search(r'FILA-(?:25|50|75|100)-\d',texts[i]):check(f'{style} p{i+1}: cabecera de tabla repetida','Registro Medida Control Descripción' in texts[i])
   for key,ref in reader.pages[i]['/Resources'].get('/Font',{}).items():
    for child in ref.get_object().get('/DescendantFonts',[ref]):
     descriptor=child.get_object().get('/FontDescriptor');check(f'{style} p{i+1}: fuente {key} incrustada',descriptor and any(k in descriptor.get_object() for k in ['/FontFile','/FontFile2','/FontFile3']))
  summary.append({'template':style,'pages':len(texts),'tocPages':len(set(i for i,_ in groups)),'tablePages':[i+1 for i,t in enumerate(texts) if 'FILA-25-' in t],'bibliographyPage':reader.get_destination_page_number(dests['mem-bibliography'])+1 if 'mem-bibliography' in dests else len(texts)})
report={'passed':sum(c['passed'] for c in checks),'total':len(checks),'documents':summary,'checks':checks}
(ROOT/'output/pdf/validacion-fase-6.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
for c in checks:
 if not c['passed']:print('FALLO:',c['name'])
print(summary);print(f"{report['passed']}/{report['total']} comprobaciones PDF de estabilidad correctas.")
raise SystemExit(0 if report['passed']==report['total'] else 1)
