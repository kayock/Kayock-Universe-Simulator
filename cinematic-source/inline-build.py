"""Convert the pinned renderer build into a file://-compatible HTML preview."""
import argparse
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("vite_html", type=Path)
parser.add_argument("cinematic_html", type=Path)
args = parser.parse_args()

template = args.vite_html.read_text(encoding="utf-8")
module_tag = re.compile(r'<script\s+type="module"\s+crossorigin\s+src="([^"]+)"></script>')
matches = list(module_tag.finditer(template))
if len(matches) != 1:
    raise SystemExit("Expected a single local Vite module.")
dist = args.vite_html.resolve().parent
module_path = (dist / matches[0][1]).resolve()
if not module_path.is_relative_to(dist):
    raise SystemExit("Vite module must be inside its output directory.")
module = module_path.read_text(encoding="utf-8")
if re.search(r"</script", module, re.I):
    raise SystemExit("Cannot safely embed raw script-tag terminator.")
output = module_tag.sub(lambda _: '<script type="module">\n' + module + '\n</script>', template)
args.cinematic_html.write_text(output, encoding="utf-8")
