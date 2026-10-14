# 원격 COG(클라우드 최적화 GeoTIFF)에서 필요한 창만 HTTP Range 로 읽는다 — 전체 파일(수백 MB)을 받지 않는다.
# 지원: 일반 TIFF/BigTIFF, 타일 배치, 압축 없음·DEFLATE(8, 32946)·LZW 제외, 예측자 1·2(정수 가로 차분)·3(실수), 다중 밴드(채널 섞임).
# 쓰는 곳: tools/flight3d/make_terrain.py (Sentinel-2 L2A 밴드 · ESA WorldCover).
import struct, zlib, math, requests
import numpy as np

_S = requests.Session()
_S.headers['User-Agent'] = 'terdien-film/1.0'

TYPES = {1: ('B', 1), 2: ('c', 1), 3: ('H', 2), 4: ('I', 4), 5: ('II', 8), 6: ('b', 1), 7: ('B', 1), 8: ('h', 2), 9: ('i', 4), 10: ('ii', 8),
         11: ('f', 4), 12: ('d', 8), 16: ('Q', 8), 17: ('q', 8), 18: ('Q', 8)}


def _get(url, a, b):
    for k in range(5):
        r = _S.get(url, headers={'Range': f'bytes={a}-{b - 1}'}, timeout=120)
        if r.status_code in (200, 206):
            return r.content
    raise IOError(f'range {a}-{b} {r.status_code}')


class COG:
    def __init__(self, url):
        self.url = url
        head = _get(url, 0, 1 << 16)
        self._buf = {0: head}
        bo = head[:2]
        self.e = '<' if bo == b'II' else '>'
        magic = struct.unpack(self.e + 'H', head[2:4])[0]
        self.big = magic == 43
        if self.big:
            off = struct.unpack(self.e + 'Q', head[8:16])[0]
        else:
            off = struct.unpack(self.e + 'I', head[4:8])[0]
        self.ifds = []
        while off:
            tags, off = self._ifd(off)
            self.ifds.append(tags)
        self.level(0)

    def level(self, k):
        """k = 0 원본, 1… = 줄인 판(overview). 화소 크기는 원본 × (원본 폭 / 이 판 폭)."""
        t = self.ifds[k]
        self.lv = k
        self.width, self.height = t[256][0], t[257][0]
        self.tw, self.th = t[322][0], t[323][0]
        self.spp = t.get(277, [1])[0]
        self.bps = t[258][0]
        self.fmt = t.get(339, [1])[0]
        self.comp = t.get(259, [1])[0]
        self.pred = t.get(317, [1])[0]
        self.planar = t.get(284, [1])[0]
        self.offsets = t[324]
        self.counts = t[325]
        t0 = self.ifds[0]
        self.scale = t0.get(33550)
        self.tie = t0.get(33922)
        self.nodata = t0.get(42113)
        self.factor = t0[256][0] / self.width
        kind = {1: 'u', 2: 'i', 3: 'f'}[self.fmt]
        self.dtype = np.dtype(f'{self.e}{kind}{self.bps // 8}')
        return self

    def _read(self, a, n):
        # 머리 64 KB 안이면 거기서, 아니면 따로 받는다
        if a + n <= len(self._buf[0]):
            return self._buf[0][a:a + n]
        return _get(self.url, a, a + n)

    def _ifd(self, off):
        e = self.e
        if self.big:
            n = struct.unpack(e + 'Q', self._read(off, 8))[0]
            raw = self._read(off + 8, n * 20 + 8)
            ent, nxt_fmt, step, cnt_fmt, val_size = 20, 'Q', 20, 'Q', 8
        else:
            n = struct.unpack(e + 'H', self._read(off, 2))[0]
            raw = self._read(off + 2, n * 12 + 4)
            ent, nxt_fmt, step, cnt_fmt, val_size = 12, 'I', 12, 'I', 4
        tags = {}
        for i in range(n):
            b = raw[i * step:(i + 1) * step]
            tag, typ = struct.unpack(e + 'HH', b[:4])
            cnt = struct.unpack(e + cnt_fmt, b[4:4 + val_size])[0]
            code, sz = TYPES.get(typ, ('B', 1))
            total = sz * cnt
            vb = b[4 + val_size:]
            if total > val_size:
                p = struct.unpack(e + ('Q' if self.big else 'I'), vb[:val_size])[0]
                data = self._read(p, total)
            else:
                data = vb[:total]
            if typ == 2:
                tags[tag] = data.decode('latin1').rstrip('\x00')
            elif typ in (5, 10):
                v = struct.unpack(e + code[0] * (2 * cnt), data)
                tags[tag] = [v[k] / v[k + 1] if v[k + 1] else 0 for k in range(0, len(v), 2)]
            else:
                tags[tag] = list(struct.unpack(e + code * cnt, data))
        nxt = struct.unpack(e + nxt_fmt, raw[n * step:n * step + (8 if self.big else 4)])[0]
        return tags, nxt

    def _tile(self, i):
        a, n = self.offsets[i], self.counts[i]
        if n == 0:
            return np.zeros((self.th, self.tw, self.spp), self.dtype)
        raw = _get(self.url, a, a + n)
        if self.comp in (8, 32946):
            raw = zlib.decompress(raw)
        elif self.comp != 1:
            raise NotImplementedError(f'compression {self.comp}')
        if self.pred == 3:
            # 실수 예측자: 바이트 단위 가로 누적 → 바이트 평면을 큰 자리부터 다시 엮는다
            nb = self.bps // 8
            row = np.frombuffer(raw, np.uint8).reshape(self.th, -1, self.spp)   # 누적 간격 = 밴드 수(libtiff fpAcc)
            row = np.cumsum(row, axis=1, dtype=np.uint8).reshape(self.th, self.tw * self.spp * nb)
            planes = row.reshape(self.th, nb, self.tw * self.spp)
            arr = np.ascontiguousarray(planes.transpose(0, 2, 1)[:, :, ::-1] if self.e == '<' else planes.transpose(0, 2, 1))
            a2 = arr.view(self.dtype.newbyteorder('<') if self.e == '<' else self.dtype).reshape(self.th, self.tw, self.spp)
            return a2
        a2 = np.frombuffer(raw, self.dtype).reshape(self.th, self.tw, self.spp).copy()
        if self.pred == 2:
            a2 = np.cumsum(a2, axis=1, dtype=self.dtype)
        return a2

    def read(self, x0, y0, x1, y1):
        """화소 창 [x0,x1) × [y0,y1) 를 (h, w, spp) 배열로."""
        x0, y0 = max(0, x0), max(0, y0)
        x1, y1 = min(self.width, x1), min(self.height, y1)
        out = np.zeros((y1 - y0, x1 - x0, self.spp), self.dtype)
        ntx = math.ceil(self.width / self.tw)
        for ty in range(y0 // self.th, (y1 - 1) // self.th + 1):
            for tx in range(x0 // self.tw, (x1 - 1) // self.tw + 1):
                t = self._tile(ty * ntx + tx)
                gx0, gy0 = tx * self.tw, ty * self.th
                sx0, sy0 = max(x0, gx0), max(y0, gy0)
                sx1, sy1 = min(x1, gx0 + self.tw), min(y1, gy0 + self.th)
                out[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = t[sy0 - gy0:sy1 - gy0, sx0 - gx0:sx1 - gx0]
        return out

    def geo(self):
        """(왼쪽 위 x, y, 화소 크기 x, 화소 크기 y) — 지금 판(level) 기준."""
        return self.tie[3], self.tie[4], self.scale[0] * self.factor, self.scale[1] * self.factor


if __name__ == '__main__':
    import sys
    c = COG(sys.argv[1])
    print('size', c.width, c.height, 'tile', c.tw, c.th, 'spp', c.spp, 'bps', c.bps, 'fmt', c.fmt, 'comp', c.comp, 'pred', c.pred, 'geo', c.geo(), 'ifds', len(c.ifds), 'nodata', c.nodata)
