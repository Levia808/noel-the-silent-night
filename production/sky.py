"""Convert NASA SVS #4851 (equatorial 4k EXR) for linear sampling. Run from repository root."""
import sys
import OpenEXR
import numpy as np
from PIL import Image

stars = OpenEXR.File(sys.argv[1]).channels()['RGB'].pixels.astype('f')
assert stars.shape == (2048, 4096, 3) and np.isfinite(stars).all()
Image.fromarray(np.uint8(255 * np.clip(stars, 0, 1))).save('public/stars.webp', quality=94)
