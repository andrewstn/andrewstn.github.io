"""Optional offline export. Hosting the regular site never requires this script."""
from base64 import b64encode
from pathlib import Path
import argparse
import re


ROOT = Path(__file__).resolve().parents[1]


def embed(path, mime):
    data = b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{data}"


def bundle():
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    assets = ROOT / "assets"
    css = (assets / "css/site.css").read_text(encoding="utf-8")
    for font in (assets / "fonts").glob("*.ttf"):
        css = css.replace("../fonts/" + font.name, embed(font, "font/ttf"))
    if "../fonts/" in css:
        raise ValueError("Unresolved font reference in stylesheet")
    # A CSS comment can contain the original license text, including double hyphens.
    licenses = "\n".join(
        (assets / "fonts" / name).read_text(encoding="utf-8")
        for name in ("dm-sans-OFL.txt", "dm-mono-OFL.txt")
    )
    page, count = re.subn(r'<link rel="stylesheet" href="assets/css/site\.css"\s*/?>',
                          lambda _: f"<style>\n{css}\n/*\n{licenses}*/\n</style>", page)
    if count != 1:
        raise ValueError("Expected one site stylesheet")

    # Only rewrite actual tags. An update can contain literal HTML examples.
    icon = embed(assets / "favicon.svg", "image/svg+xml")
    page = re.sub(r'(<link\b[^>]*\bhref=")assets/favicon\.svg"',
                  lambda m: m[1] + icon + '"', page)
    page = re.sub(r'(<img\b[^>]*\bsrc=")assets/images/([\w.-]+\.webp)"',
                  lambda m: m[1] + embed(assets / "images" / m[2], "image/webp") + '"', page)
    for script in ("landscapes.js", "site.js", "editor.js"):
        tag = r'<script src="assets/js/' + re.escape(script) + r'" defer(?:="")?></script>'
        code = (assets / "js" / script).read_text(encoding="utf-8")
        page, count = re.subn(tag, lambda _: f"<script>\n{code}</script>", page)
        if count != 1:
            raise ValueError(f"Expected one script tag for {script}")
    page = page.replace('<p class="muted">Save the downloaded index.html beside the assets folder to keep your changes.',
                        '<p class="muted">Download a standalone HTML copy to keep your changes.')
    if re.search(r'<(?:link|img|script)\b[^>]*\b(?:src|href)="assets/', page):
        raise ValueError("Unresolved asset reference in export")
    return page


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, help="New HTML file outside this repository")
    output = parser.parse_args().output.resolve()
    if ROOT in output.parents or output.suffix.lower() != ".html":
        parser.error("Choose an .html path outside the repository")
    html = bundle()
    with output.open("x", encoding="utf-8") as destination:
        destination.write(html)
    print(output)
