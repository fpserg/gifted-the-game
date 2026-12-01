# L1b technical preparation of the approved medallions: transparency outside the round medallion + WebP.
# The composition is unchanged: every pixel that is not the light outer background keeps its exact RGB;
# only the background connected to the image border becomes transparent, with a 1-3 px antialiased edge
# (edge colour un-mixed from the grey background). Usage: python3 -I prepare.py <src.png> <sha256> <out.webp> <report.json>
import sys, json, hashlib
import numpy as np
from PIL import Image
from scipy import ndimage

src, want, out, rep = sys.argv[1:5]
data = open(src, 'rb').read()
got = hashlib.sha256(data).hexdigest()
assert got == want, f'{src}: SHA-256 {got} is not the approved {want}'
im = Image.open(src)
assert im.size == (1254, 1254) and im.mode == 'RGB', (im.size, im.mode)
rgb = np.asarray(im).astype(np.float64)

# Background colour: median of the four 24x24 corners.
corners = np.concatenate([rgb[:24, :24].reshape(-1, 3), rgb[:24, -24:].reshape(-1, 3), rgb[-24:, :24].reshape(-1, 3), rgb[-24:, -24:].reshape(-1, 3)])
bg = np.median(corners, axis=0)
dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))          # colour distance to the background
sat = rgb.max(axis=2) - rgb.min(axis=2)

# Exterior = background-like pixels connected to the border (flood fill), never inside the medallion.
bgish = (dist < 28) & (sat < 14)
lab, _ = ndimage.label(bgish)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
exterior = np.isin(lab, list(border))

# Antialiased edge: pixels within 3 px of the exterior get alpha from their distance to the background.
near = ndimage.binary_dilation(exterior, iterations=3) & ~exterior
alpha = np.ones(dist.shape)
alpha[exterior] = 0.0
edge_a = np.clip((dist - 10) / 70.0, 0.0, 1.0)
alpha[near] = np.maximum(edge_a[near], 0.0)
out_rgb = rgb.copy()
m = near & (alpha > 0) & (alpha < 1)
a = alpha[m][:, None]
out_rgb[m] = np.clip((rgb[m] - (1 - a) * bg) / a, 0, 255)  # un-mix the grey background from edge pixels
out_rgb[alpha == 0] = 0

rgba = np.dstack([out_rgb, alpha * 255]).round().astype(np.uint8)
Image.fromarray(rgba, 'RGBA').save(out, 'WEBP', quality=92, alpha_quality=100, method=6, exact=False)

# Report and invariants.
untouched = ~exterior & ~near
ys, xs = np.nonzero(~exterior)
cx, cy = xs.mean(), ys.mean()
r = np.sqrt((xs - cx) ** 2 + (ys - cy) ** 2)
rep_data = {
  'source': src, 'source_sha256': got, 'size': im.size, 'background_rgb': bg.round(1).tolist(),
  'opaque_px_identical': int(untouched.sum()), 'edge_px': int(near.sum()), 'transparent_px': int(exterior.sum()),
  'transparent_max_saturation': float(sat[exterior].max()), 'transparent_max_dist': float(dist[exterior].max()),
  'object_center': [round(cx, 1), round(cy, 1)], 'object_radius_max': round(float(r.max()), 1),
  'output': out, 'output_bytes': len(open(out, 'rb').read()), 'output_sha256': hashlib.sha256(open(out, 'rb').read()).hexdigest(),
}
# Decoded WebP vs source inside the medallion (lossy encoding error only).
dec = np.asarray(Image.open(out).convert('RGBA')).astype(np.float64)
diff = np.abs(dec[..., :3] - rgb)[untouched]
rep_data['webp_vs_source_mean_abs'] = round(float(diff.mean()), 3)
rep_data['webp_vs_source_p99_abs'] = float(np.percentile(diff, 99))
rep_data['webp_alpha_exterior_max'] = int(dec[..., 3][exterior].max())
rep_data['webp_alpha_interior_min'] = int(dec[..., 3][untouched].min())
json.dump(rep_data, open(rep, 'w'), indent=1)
print(json.dumps(rep_data))
