"""Quick PIL preview of src/config/orthMap.json (debug aid)."""
import json, sys
from PIL import Image, ImageDraw
d = json.load(open('src/config/orthMap.json'))
K = 2
im = Image.new('RGB', (d['W'] * K, d['H'] * K), (243, 247, 244))
g = ImageDraw.Draw(im)
P = lambda f: [(f[i] * K, f[i + 1] * K) for i in range(0, len(f), 2)]
for f in d['fields']: g.polygon(P(f), fill=(226, 238, 220), outline=(255, 255, 255))
for f in d['meadows']: g.polygon(P(f), fill=(214, 233, 208))
for f in d['water']: g.polygon(P(f), fill=(79, 159, 214))
for f in d['islands']: g.polygon(P(f), fill=(243, 247, 244))
for f in d['woods']: g.polygon(P(f), fill=(190, 218, 184))
for s in d['streams']: g.line(P(s['p']), fill=(79, 159, 214), width=s['w'] * K)
for s in d['dams']: g.line(P(s), fill=(140, 170, 120), width=12 * K)
for s in d['minor']: g.line(P(s), fill=(200, 180, 140), width=7 * K)
for s in d['major']: g.line(P(s), fill=(220, 170, 90), width=10 * K)
h = d['houses']
for i in range(0, len(h), 5):
    x, y, s = h[i] * K, h[i + 1] * K, h[i + 2] * K
    g.rectangle([x - s / 2, y - s / 2, x + s / 2, y + s / 2], fill=(190, 80, 60))
t = d['trees']
for i in range(0, len(t), 4):
    x, y = t[i] * K, t[i + 1] * K
    g.ellipse([x - 4 * K, y - 4 * K, x + 4 * K, y + 4 * K], fill=(90, 150, 90))
g.line(P(d['route']), fill=(230, 57, 70), width=3 * K)
for k, s in d['stations'].items():
    g.ellipse([s['x'] * K - 20, s['y'] * K - 20, s['x'] * K + 20, s['y'] * K + 20], fill=(29, 53, 87))
    g.text((s['x'] * K + 24, s['y'] * K - 6), k, fill=(0, 0, 0))
for k, (x, y) in d['landmarks'].items():
    g.rectangle([x * K - 8, y * K - 8, x * K + 8, y * K + 8], outline=(255, 200, 0), width=4)
im.save(sys.argv[1] if len(sys.argv) > 1 else '/tmp/map.png')
