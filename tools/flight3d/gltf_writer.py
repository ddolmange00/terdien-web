# glTF 2.0(.glb) 쓰기 + 법선(각도 기준 나눔) + PBR 재질 도우미 — build_h225.py · build_base.py 공용. numpy·PIL 만.
import io, json, math, struct
import numpy as np

# ------------------------------------------------------------------ 법선(각도 기준 나눔)
def tri_faces(faces):
    out = []
    for f in faces:
        for k in range(1, len(f) - 1):
            out.append((f[0], f[k], f[k + 1]))
    return np.array(out, np.int64)


def split_normals(V, T, max_deg=55.0, merge_pos=False):
    """면 법선을 각도 기준으로 묶어 정점 법선을 만든다. 반환 (V', N', T', src_index)."""
    p0, p1, p2 = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    fn = np.cross(p1 - p0, p2 - p0)
    area = np.linalg.norm(fn, axis=1, keepdims=True)
    fnu = fn / (area + 1e-12)
    key = np.arange(len(V))
    if merge_pos:
        q = np.round(V * 2000).astype(np.int64)
        _, key = np.unique(q, axis=0, return_inverse=True)
        key = key.ravel()
    cos_t = math.cos(math.radians(max_deg))
    corners = T.ravel(); cf = np.repeat(np.arange(len(T)), 3)
    order = np.argsort(key[corners], kind='stable')
    newV, newN, src = [], [], []
    corner_new = np.empty(len(corners), np.int64)
    i = 0
    K = key[corners][order]
    while i < len(order):
        j = i
        while j < len(order) and K[j] == K[i]:
            j += 1
        grp = order[i:j]
        # 같은 위치의 모서리들을 법선 각도로 묶음(탐욕)
        clusters = []
        for c in grp:
            n = fnu[cf[c]]
            for cl in clusters:
                if np.dot(cl[0], n) > cos_t:
                    cl[1].append(c); cl[2] += fn[cf[c]]; break
            else:
                clusters.append([n.copy(), [c], fn[cf[c]].copy()])
        for cl in clusters:
            nn = cl[2] / (np.linalg.norm(cl[2]) + 1e-12)
            # 같은 원래 정점별로 새 정점(uv 이음매 보존)
            by_src = {}
            for c in cl[1]:
                s0 = corners[c]
                if s0 not in by_src:
                    by_src[s0] = len(newV); newV.append(V[s0]); newN.append(nn); src.append(s0)
                corner_new[c] = by_src[s0]
        i = j
    return np.array(newV), np.array(newN), corner_new.reshape(-1, 3), np.array(src)


def orient_outward(V, T):
    p0, p1, p2 = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    vol = np.einsum('ij,ij->i', p0, np.cross(p1, p2)).sum()
    return T if vol > 0 else T[:, ::-1]


# ------------------------------------------------------------------ glTF 쓰기
class GLB:
    def __init__(self):
        self.bin = bytearray(); self.views = []; self.acc = []; self.meshes = []; self.nodes = []
        self.mats = []; self.mat_idx = {}; self.images = []; self.textures = []; self.samplers = [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 10497}]
        self.ext_used = set()

    def _view(self, data, target=None):
        while len(self.bin) % 4: self.bin += b'\0'
        off = len(self.bin); self.bin += data
        v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: v['target'] = target
        self.views.append(v); return len(self.views) - 1

    def accessor(self, arr, ctype, typ, target, minmax=False):
        arr = np.ascontiguousarray(arr)
        vi = self._view(arr.tobytes(), target)
        acc = {'bufferView': vi, 'componentType': ctype, 'count': int(arr.shape[0]), 'type': typ}
        if minmax:
            acc['min'] = [float(x) for x in arr.min(0)]; acc['max'] = [float(x) for x in arr.max(0)]
        self.acc.append(acc); return len(self.acc) - 1

    def image(self, img, mime='image/webp', quality=90):
        b = io.BytesIO()
        if mime == 'image/webp':
            img.save(b, 'WEBP', quality=quality, method=6); self.ext_used.add('EXT_texture_webp')
        else:
            img.save(b, 'PNG', optimize=True)
        vi = self._view(b.getvalue())
        self.images.append({'bufferView': vi, 'mimeType': mime})
        ii = len(self.images) - 1
        t = {'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': ii}}} if mime == 'image/webp' else {'sampler': 0, 'source': ii}
        self.textures.append(t); return len(self.textures) - 1

    def material(self, name, m):
        if name in self.mat_idx: return self.mat_idx[name]
        self.mats.append(m); self.mat_idx[name] = len(self.mats) - 1; return self.mat_idx[name]

    def mesh(self, name, prims):
        self.meshes.append({'name': name, 'primitives': prims}); return len(self.meshes) - 1

    def prim(self, V, N, T, mat, UV=None):
        p = {'attributes': {'POSITION': self.accessor(V.astype(np.float32), 5126, 'VEC3', 34962, True),
                            'NORMAL': self.accessor(N.astype(np.float32), 5126, 'VEC3', 34962)},
             'indices': self.accessor(T.astype(np.uint32).ravel(), 5125, 'SCALAR', 34963), 'material': mat}
        if UV is not None:
            p['attributes']['TEXCOORD_0'] = self.accessor(UV.astype(np.float32), 5126, 'VEC2', 34962)
        return p

    def node(self, n):
        self.nodes.append(n); return len(self.nodes) - 1

    def write(self, path, root_children):
        j = {'asset': {'version': '2.0', 'generator': 'terdien build_h225.py'}, 'scene': 0,
             'scenes': [{'nodes': root_children}], 'nodes': self.nodes, 'meshes': self.meshes, 'materials': self.mats,
             'accessors': self.acc, 'bufferViews': self.views, 'buffers': [{'byteLength': len(self.bin)}]}
        if self.images:
            j['images'] = self.images; j['textures'] = self.textures; j['samplers'] = self.samplers
        if self.ext_used:
            j['extensionsUsed'] = sorted(self.ext_used); j['extensionsRequired'] = sorted(self.ext_used)
        js = json.dumps(j, separators=(',', ':')).encode()
        while len(js) % 4: js += b' '
        while len(self.bin) % 4: self.bin += b'\0'
        total = 12 + 8 + len(js) + 8 + len(self.bin)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(self.bin), 0x004E4942)); f.write(self.bin)


def to_gltf(v):
    """[x(좌현), u(앞), z(위)] → glTF [X, Y, Z] = (x, z, u)."""
    v = np.asarray(v, float)
    return np.stack([v[:, 0], v[:, 2], v[:, 1]], 1)


# ------------------------------------------------------------------ 조립
def srgb2lin(c):
    c = np.asarray(c, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def pbr(rgb, rough, metal=0.0, double=False, **kw):
    m = {'pbrMetallicRoughness': {'baseColorFactor': [*map(float, srgb2lin(rgb)), 1.0], 'roughnessFactor': rough, 'metallicFactor': metal}}
    if double: m['doubleSided'] = True
    m.update(kw); return m


