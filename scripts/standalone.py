"""Bundle the dashboard into one portable offline file without changing its inputs."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
source = ROOT / 'dashboard'
html = (source / 'index.html').read_text()
html = html.replace('<link rel="stylesheet" href="style.css">',
                    '<style>' + (source / 'style.css').read_text() + '</style>')
for filename in ['data.js', 'app.js']:
    html = html.replace(f'<script src="{filename}"></script>',
                        '<script>' + (source / filename).read_text() + '</script>')
out = ROOT / 'outputs/shipment-performance.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html)
print(out.relative_to(ROOT))
