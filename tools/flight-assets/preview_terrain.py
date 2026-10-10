import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
D = Path(sys.argv[1]); m = json.loads((D/"meta.json").read_text(encoding="utf-8"))
h = np.asarray(Image.open(D/"terrain-height.png")).astype(np.float32)
h = h/65535*(m["height"]["max_m"]-m["height"]["min_m"])
N = h.shape[0]; px = m["width_m"]/N
gy, gx = np.gradient(h, px); nx, ny = -gx, -gy; nz = np.ones_like(h)
l = np.array([-0.5, -0.6, 0.62]); l /= np.linalg.norm(l)
shade = np.clip((nx*l[0]+ny*l[1]+nz*l[2])/np.sqrt(nx*nx+ny*ny+1), 0, 1)
col = np.asarray(Image.open(D/"terrain-color.webp").convert("RGB").resize((N, N)), np.float32)/255
img = Image.fromarray((np.clip(col*(0.35+0.85*shade)[...,None],0,1)*255).astype(np.uint8))
dr = ImageDraw.Draw(img)
pts = [(u*N, v*N) for u, v in m["route_uv"]]
dr.line(pts, fill=(255, 210, 90), width=3)
for c in m["checkpoints"]:
    x, y = c["u"]*N, c["v"]*N; dr.ellipse([x-6, y-6, x+6, y+6], outline=(255,255,255), width=2)
img.save(D/"terrain-preview.webp", quality=80)
