"""Cut animal heads out of photos using macOS Vision subject lifting.

Usage: .venv-tools/bin/python tools/cutout.py <jobs.json> <out_dir>
jobs.json: [{"id": "c01", "src": "animal_pics/IMG.JPG", "box": [x0, y0, x1, y1], "rot": 0}, ...]
  box is normalised (0..1) in the EXIF-oriented image; rot = degrees counter-clockwise applied after cropping.
Writes <out_dir>/<id>.png: square, transparent background, 384x384, subject centred.
"""
import json
import os
import sys
import tempfile

import Quartz
import Vision
from Foundation import NSURL, NSIndexSet
from PIL import Image, ImageOps

SIZE = 384


def vision_mask(png_path: str, tmpdir: str) -> Image.Image | None:
    url = NSURL.fileURLWithPath_(png_path)
    handler = Vision.VNImageRequestHandler.alloc().initWithURL_options_(url, {})
    req = Vision.VNGenerateForegroundInstanceMaskRequest.alloc().init()
    ok, err = handler.performRequests_error_([req], None)
    if not ok or not req.results():
        return None
    res = req.results()[0]
    ctx = Quartz.CIContext.contextWithOptions_(None)
    cs = Quartz.CGColorSpaceCreateWithName(Quartz.kCGColorSpaceSRGB)
    best, best_score = None, -1e18
    for inst in res.allInstances():
        buf, err = res.generateScaledMaskForImageForInstances_fromRequestHandler_error_(
            NSIndexSet.indexSetWithIndex_(inst), handler, None)
        if buf is None:
            continue
        ci = Quartz.CIImage.imageWithCVPixelBuffer_(buf)
        p = os.path.join(tmpdir, f'm{inst}.png')
        ctx.writePNGRepresentationOfImage_toURL_format_colorSpace_options_error_(
            ci, NSURL.fileURLWithPath_(p), Quartz.kCIFormatRGBA8, cs, {}, None)
        m = Image.open(p).convert('L')
        bbox = m.point(lambda v: 255 if v > 128 else 0).getbbox()
        if not bbox:
            continue
        w, h = m.size
        cx, cy = (bbox[0] + bbox[2]) / 2 / w, (bbox[1] + bbox[3]) / 2 / h
        area = (bbox[2] - bbox[0]) * (bbox[3] - bbox[1]) / (w * h)
        score = area - 2.5 * ((cx - 0.5) ** 2 + (cy - 0.5) ** 2)  # big and central wins
        if score > best_score:
            best, best_score = m, score
    return best


def run(jobs, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for j in jobs:
            im = ImageOps.exif_transpose(Image.open(j['src'])).convert('RGB')
            W, H = im.size
            x0, y0, x1, y1 = j['box']
            crop = im.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
            if j.get('rot'):
                crop = crop.rotate(j['rot'], expand=True)
            crop.thumbnail((1400, 1400))
            src_png = os.path.join(tmp, j['id'] + '.png')
            crop.save(src_png)
            mask = vision_mask(src_png, tmp)
            if mask is None:
                print(j['id'], 'NO SUBJECT')
                continue
            mask = mask.resize(crop.size)
            rgba = crop.convert('RGBA')
            rgba.putalpha(mask)
            bbox = mask.point(lambda v: 255 if v > 20 else 0).getbbox()
            rgba = rgba.crop(bbox)
            side = max(rgba.size)
            sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
            sq.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2))
            sq = sq.resize((SIZE, SIZE), Image.LANCZOS)
            sq.save(os.path.join(out_dir, j['id'] + '.png'))
            print(j['id'], 'ok')


if __name__ == '__main__':
    run(json.load(open(sys.argv[1])), sys.argv[2])
