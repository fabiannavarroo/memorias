"""Inspección de estilo de solo lectura; no exporta nombres ni texto académico."""
from collections import Counter
from pathlib import Path
import hashlib
import json
import pdfplumber
ROOT = Path(__file__).resolve().parents[1]
source = ROOT / 'memoria_borrador.pdf'
report = {'sha256': hashlib.sha256(source.read_bytes()).hexdigest(), 'pages': []}
with pdfplumber.open(source) as pdf:
    for i, page in enumerate(pdf.pages):
        report['pages'].append({
            'page': i+1, 'sizePt': [page.width, page.height],
            'fontSizesPt': Counter(round(c['size'], 1) for c in page.chars).most_common(8),
            'fonts': sorted({c['fontname'].split('+')[-1] for c in page.chars}),
            'textColors': Counter(str(c['non_stroking_color']) for c in page.chars).most_common(4),
            'rulesPt': [[round(line['x0'],2), round(line['top'],2), round(line['x1'],2)] for line in page.lines],
        })
(ROOT / 'docs/reference-metrics.json').write_text(json.dumps(report, indent=2)+'\n')
print(f"Referencia analizada sin modificar: {len(report['pages'])} páginas.")
