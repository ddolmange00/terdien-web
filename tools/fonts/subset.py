"""사이트 전용 글꼴 — 빌드 결과(dist)에 실제로 쓰인 글자만 남긴 Wanted Sans 가변 글꼴을 만들어 모든 쪽 머리에 넣는다.
대표님 2026-10-14 선택(B · Wanted Sans). 원본 = tools/fonts/src/WantedSansVariable.ttf(OFL 1.1, 예약 이름 없음 — 줄여 쓰기 허용).
왜: 조각 글꼴(unicode-range 92조각)은 한 쪽에 조각 16~20개를 따로 받는다(첫 방문 420 KB · 해외 거점이면 왕복마다 느림).
    쓰는 글자만 담은 파일 하나 + HTML 과 함께 미리 받기(preload)면 요청 하나로 끝난다.
- 글자 = dist 의 HTML·JS·CSS 전부(JS 의 \\uXXXX 도 풂) + ASCII 전체. 굵기 축은 사이트가 쓰는 400~700 으로 좁힌다.
- 결과 = dist/fonts/wanted/wanted-<해시>.woff2, 모든 dist/**/*.html 의 </head> 앞에 preload + @font-face(unicode-range = 담은 글자).
  HTML 은 늘 새로 받으므로 해시 이름과 어긋나지 않는다. 빠진 글자는 다음 글꼴(Pretendard)로.
- WOFF2 압축의 brotli 는 tools/fonts/brotli.py(Node 내장 zlib 연결)로 — 파이썬 패키지를 따로 설치하지 않는다.
사용: py -3.12 tools/fonts/subset.py [dist]   (npm run build 가 astro build 뒤에 부른다)
"""
import glob, hashlib, html, io, os, re, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fontTools.ttLib import TTFont  # noqa: E402
from fontTools import subset  # noqa: E402
from fontTools.varLib import instancer  # noqa: E402

DIST = sys.argv[1] if len(sys.argv) > 1 else 'dist'
SRC = os.path.join(HERE, 'src', 'WantedSansVariable.ttf')
FAMILY = 'Wanted Sans Variable'
WGHT = (400, 700)
MARK = '<!-- site-font -->'


def collect():
    chars = set(chr(c) for c in range(0x20, 0x7F))
    files = glob.glob(f'{DIST}/**/*.html', recursive=True) + glob.glob(f'{DIST}/_astro/*.js') + glob.glob(f'{DIST}/_astro/*.css')
    for p in files:
        s = open(p, encoding='utf-8', errors='replace').read()
        if p.endswith('.js'):
            s = re.sub(r'\\u\{([0-9a-fA-F]+)\}', lambda m: chr(int(m.group(1), 16)), s)
            s = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), s)
        if p.endswith('.html'):
            s = html.unescape(s)
        chars.update(s)
    return chars, len(files)


def ranges(cps):
    cps = sorted(cps); out = []; a = b = cps[0]
    for c in cps[1:]:
        if c == b + 1: b = c
        else: out.append((a, b)); a = b = c
    out.append((a, b))
    return ','.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in out)


def main():
    t0 = time.time()
    chars, nfiles = collect()
    font = TTFont(SRC, recalcTimestamp=False)   # 수정 시각을 원본 그대로 — 같은 글자면 같은 해시(재방문자가 다시 받지 않게)
    cmap = font.getBestCmap()
    use = sorted({ord(c) for c in chars if ord(c) in cmap})
    opt = subset.Options(); opt.layout_features = ['*']; opt.name_IDs = ['*']; opt.notdef_outline = True
    ss = subset.Subsetter(opt); ss.populate(unicodes=use); ss.subset(font)   # 글자 먼저 줄이고
    font = instancer.instantiateVariableFont(font, {'wght': WGHT})            # 굵기 축을 좁힌다(반대 순서면 gvar 가 어긋남)
    buf = io.BytesIO(); font.flavor = 'woff2'; font.save(buf); data = buf.getvalue()
    name = f'wanted-{hashlib.sha256(data).hexdigest()[:10]}.woff2'
    out = os.path.join(DIST, 'fonts', 'wanted'); os.makedirs(out, exist_ok=True)
    for old in glob.glob(os.path.join(out, 'wanted-*.woff2')): os.remove(old)
    open(os.path.join(out, name), 'wb').write(data)
    url = f'/fonts/wanted/{name}'
    head = (f'{MARK}<link rel="preload" href="{url}" as="font" type="font/woff2" crossorigin>'
            f'<style>@font-face{{font-family:"{FAMILY}";font-style:normal;font-display:swap;font-weight:{WGHT[0]} {WGHT[1]};'
            f'src:url({url}) format("woff2-variations"),url({url}) format("woff2");unicode-range:{ranges(use)}}}</style>')
    n = 0
    for p in glob.glob(f'{DIST}/**/*.html', recursive=True):
        s = open(p, encoding='utf-8').read()
        s = re.sub(re.escape(MARK) + r'<link rel="preload"[^>]*><style>@font-face\{[^<]*\}</style>', '', s)
        if '</head>' not in s: continue
        s = s.replace('</head>', head + '</head>', 1); n += 1
        open(p, 'w', encoding='utf-8', newline='\n').write(s)
    hangul = sum(1 for c in use if 0xAC00 <= c <= 0xD7A3)
    print(f'[글꼴] {FAMILY} {WGHT[0]}–{WGHT[1]} · 글자 {len(use)}개(한글 {hangul}) · {len(data) // 1024} KB · 쪽 {n}개 · 읽은 파일 {nfiles}개 · {time.time() - t0:.1f}s → {url}')


if __name__ == '__main__':
    main()
