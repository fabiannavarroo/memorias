"""Verifica índice por destinos PDF reales, enlaces, numeración, bibliografía y maquetación."""
from pathlib import Path
import json,re
import pdfplumber
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1]
checks=[]
def check(name,passed):checks.append({'name':name,'passed':bool(passed)})
cases=[ROOT/f'output/pdf/fase-5-{style}.pdf' for style in ['academica-clasica','tecnica-minimalista','academica-moderna']]+[ROOT/'output/pdf/fase-5-indice-largo.pdf',ROOT/'tmp/pdfs/fase-5/indice-horizontal.pdf']
for path in cases:
 name=path.stem;reader=PdfReader(path);dests={str(k).lstrip("/"):v for k,v in reader.named_destinations.items()}
 with pdfplumber.open(path) as pdf:
  texts=[p.extract_text() or '' for p in pdf.pages];full='\n'.join(texts)
  check(f'{name}: portada sin número','pág.' not in texts[0])
  check(f'{name}: índice incluido','Índice de contenidos' in texts[1])
  check(f'{name}: bibliografía manual','Alicia Ejemplo. Manual ficticio de ensayo. 2026.' in full and 'Bruno Demostración.' in full)
  check(f'{name}: citas con localizador','[1, p. 12]' in full and 'Segunda fuente [2]' in full)
  check(f'{name}: referencias cruzadas actualizadas','referencia a Figura 1, Tabla 1 y apartado 2' in full)
  check(f'{name}: marcador final intacto',full.count('FIN-FASE-5')==1)
  check(f'{name}: cinco figuras numeradas',all(f'Figura {i}.' in full for i in range(1,6)))
  check(f'{name}: dos tablas numeradas',all(f'Tabla {i}.' in full for i in range(1,3)))
  count_links=0;toc_pages=set();toc_groups={}
  for i,page in enumerate(reader.pages):
   for ref in page.get('/Annots',[]):
    annot=ref.get_object();dest=annot.get('/Dest');action=annot.get('/A')
    if dest is None and action and action.get('/S')=='/GoTo':dest=action.get('/D')
    if dest is None:continue
    key=str(dest).lstrip('/')
    if key not in dests:check(f'{name}: destino {key} existe',False);continue
    target=reader.get_destination_page_number(dests[key]);check(f'{name}: enlace {key} resuelto',target is not None and 0<=target<len(reader.pages));count_links+=1
    # TOC is before first content heading; other links are citations/cross references.
    first=reader.get_destination_page_number(dests['mem-block-inicio'])
    if i<first:
     toc_pages.add(i)
     toc_groups.setdefault((i,key),[]).append(annot['/Rect'])
  for (i,key),rects in toc_groups.items():
   top=min(pdf.pages[i].height-float(rect[3]) for rect in rects);bottom=max(pdf.pages[i].height-float(rect[1]) for rect in rects)
   words=[w for w in pdf.pages[i].extract_words() if w['x0']>pdf.pages[i].width*.7 and w['top']>=top-2 and w['bottom']<=bottom+3 and re.fullmatch(r'\d+',w['text'])]
   target=reader.get_destination_page_number(dests[key]);check(f'{name}: número real en índice para {key}',any(w['text']==str(7+target-1) for w in words))
  check(f'{name}: enlaces internos presentes',count_links>=9)
  if 'largo' in name or 'horizontal' in name:check(f'{name}: índice en varias páginas',len(toc_pages)>=2)
  uris=[str(ref.get_object()['/A']['/URI']) for page in reader.pages for ref in page.get('/Annots',[]) if ref.get_object().get('/A',{}).get('/S')=='/URI']
  check(f'{name}: URL de referencia enlazada','https://example.org/manual-ficticio' in uris)
  check(f'{name}: DOI enlazado','https://doi.org/10.1234/ejemplo-ficticio' in uris)
  for i,page in enumerate(pdf.pages):
   horizontal='horizontal' in name
   check(f'{name} p{i+1}: A4',abs(page.width-(841.89 if horizontal else 595.28))<1 and abs(page.height-(595.28 if horizontal else 841.89))<1)
   check(f'{name} p{i+1}: glifos dentro del papel',all(c['x0']>=-1 and c['x1']<=page.width+1 and c['top']>=-1 and c['bottom']<=page.height+1 for c in page.chars))
   if i>0:check(f'{name} p{i+1}: numeración correlativa',f'pág. {7+i-1}' in texts[i])
   for key,ref in reader.pages[i]['/Resources'].get('/Font',{}).items():
    font=ref.get_object()
    for child in font.get('/DescendantFonts',[ref]):
     descriptor=child.get_object().get('/FontDescriptor');check(f'{name} p{i+1}: fuente {key} incrustada',descriptor and any(k in descriptor.get_object() for k in ['/FontFile','/FontFile2','/FontFile3']))
report={'passed':sum(c['passed'] for c in checks),'total':len(checks),'checks':checks}
(ROOT/'output/pdf/validacion-fase-5.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
for c in checks:
 if not c['passed']:print('FALLO:',c['name'])
print(f"{report['passed']}/{report['total']} comprobaciones PDF de referencias e índice correctas.")
raise SystemExit(0 if report['passed']==report['total'] else 1)
