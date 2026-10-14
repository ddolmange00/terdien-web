"""fontTools 의 WOFF2 읽기·쓰기가 부르는 brotli 를 Node 내장 zlib(brotli)로 대신하는 연결 — 파이썬 brotli 패키지를 따로 설치하지 않으려고.
tools/fonts/subset.py 가 sys.path 앞에 이 폴더를 넣어 쓴다. compress/decompress 만(fontTools 가 쓰는 것)."""
import subprocess

MODE_GENERIC, MODE_TEXT, MODE_FONT = 0, 1, 2
_JS = r"""
const z = require('zlib'); const ch = []; process.stdin.on('data', (d) => ch.push(d)).on('end', () => {
  const b = Buffer.concat(ch), [op, mode, q] = process.argv.slice(1);
  const out = op === 'c' ? z.brotliCompressSync(b, { params: { [z.constants.BROTLI_PARAM_MODE]: +mode, [z.constants.BROTLI_PARAM_QUALITY]: +q, [z.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }) : z.brotliDecompressSync(b);
  process.stdout.write(out);
});"""

def _run(args, data):
    r = subprocess.run(['node', '-e', _JS, *args], input=data, capture_output=True, check=True)
    return r.stdout

def compress(data, mode=MODE_GENERIC, quality=11, lgwin=22, lgblock=0):
    return _run(['c', str(mode), str(quality)], bytes(data))

def decompress(data):
    return _run(['d', '0', '0'], bytes(data))

class error(Exception):
    pass
