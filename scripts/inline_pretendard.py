"""Pretendard 가변 글꼴의 동적 서브셋 중 페이지에 실제로 쓰인 글자를 담은 조각만 골라 base64 @font-face 로 페이지에 넣는다.
사용: python scripts/inline_pretendard.py <원본.src.html> <배포.html> <내려받기_폴더>
원본의 /*PRETENDARD*/ 자리에 넣어 배포본을 만든다. 글꼴 조각은 내려받기 폴더에 캐시한다."""
import base64, os, re, sys, urllib.request

src, page, dl = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(dl, exist_ok=True)
html = open(src, encoding='utf-8').read()
css_path = os.path.join(dl, 'subset.css')
used = {ord(c) for c in html if ord(c) > 32}
# 숫자 조합(fmt 결과)·기호를 넉넉히 포함
used |= set(range(0x20, 0x7f)) | {0x00B7, 0x2014, 0x2013, 0x25B2, 0x25BC, 0x25B6, 0x2026}

BASE = 'https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/'
if not os.path.exists(css_path):
    urllib.request.urlretrieve(BASE + 'pretendardvariable-dynamic-subset.css', css_path)
css = open(css_path, encoding='utf-8').read()
blocks = re.findall(r'@font-face\s*\{(.*?)\}', css, re.S)
out, total = [], 0
for b in blocks:
    url = re.search(r'url\(([^)]+)\)', b).group(1).strip('\'"')
    rng = re.search(r'unicode-range:\s*([^;]+);', b).group(1)
    spans = []
    for part in rng.split(','):
        part = part.strip()[2:]
        a, _, z = part.partition('-')
        spans.append((int(a, 16), int(z or a, 16)))
    if not any(any(a <= u <= z for a, z in spans) for u in used):
        continue
    name = os.path.basename(url)
    local = os.path.join(dl, name)
    if not os.path.exists(local):
        urllib.request.urlretrieve(BASE + url.lstrip('./'), local)
    data = open(local, 'rb').read()
    assert data[:4] == b'wOF2', name
    total += len(data)
    out.append("@font-face{font-family:'Pretendard Variable';font-style:normal;font-display:swap;font-weight:45 920;"
               f"src:url(data:font/woff2;base64,{base64.b64encode(data).decode()}) format('woff2-variations');unicode-range:{rng.strip()}}}")
face = '/* Pretendard Variable (SIL OFL 1.1, github.com/orioncactus/pretendard) — 이 페이지에 쓰인 글자를 담은 조각만 포함 */\n' + '\n'.join(out)
assert html.count('/*PRETENDARD*/') == 1
open(page, 'w', encoding='utf-8').write(html.replace('/*PRETENDARD*/', face))
print(f'subsets={len(out)} woff2_bytes={total}')
