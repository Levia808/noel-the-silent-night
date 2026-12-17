"""Run after production/terrain/assemble.py. Requires Pillow, numpy, ffmpeg and npm ci."""
from pathlib import Path
from io import BytesIO
import gzip
import json
import struct
import subprocess
import numpy as np
from PIL import Image

assets = Path('public')
target = assets / 'intro'
target.mkdir(exist_ok=True)


def terrain(name, size, ratio):
    # Retain gltfpack's quantization transforms and meshopt stream. Only replace JPEGs.
    temp = Path('.work/terrain') / (name + '.glb')
    subprocess.run(['node', 'node_modules/gltfpack/cli.js', '-i', str(temp.with_name('alpine-ranges-low.glb')),
                    '-o', str(temp), '-cc', '-vp', '16', '-si', ratio, '-se', '0.00035'], check=True)
    data = temp.read_bytes()
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:end])
    binary = data[end+8:]
    out = bytearray()
    start = 0
    for image in doc['images']:
        view = doc['bufferViews'][image['bufferView']]
        assert image['mimeType'] == 'image/jpeg' and view['byteOffset'] == start
        source = Image.open(BytesIO(binary[start:start + view['byteLength']]))
        source.thumbnail((size, size), Image.Resampling.LANCZOS)
        jpg = BytesIO()
        source.save(jpg, 'JPEG', quality=85, optimize=True)
        start += (view['byteLength'] + 3) & ~3
        view.update(byteOffset=len(out), byteLength=jpg.tell())
        out.extend(jpg.getvalue())
        out.extend(bytes(-len(out) % 4))
    for view in doc['bufferViews']:
        if view['buffer']:
            stream = view['extensions']['EXT_meshopt_compression']
            assert stream['byteOffset'] >= start
            stream['byteOffset'] += len(out) - start
    out.extend(binary[start:])
    doc['buffers'][0]['byteLength'] = len(out)
    meta = json.dumps(doc, separators=(',', ':')).encode()
    meta += b' ' * (-len(meta) % 4)
    head = struct.pack('<4sIII4s', b'glTF', 2, 28+len(out)+len(meta), len(meta), b'JSON')
    (target / (name+'.glb')).write_bytes(head + meta + struct.pack('<I4s', len(out), b'BIN') + out)


terrain('alps', 1536, '0.25')
terrain('pass', 384, '0.045')
for name, width in [('stars', 1536), ('spruce', 640), ('night', 1536), ('bark', 192), ('powder', 256)]:
    im = Image.open(assets / (name+'.webp'))
    im.thumbnail((width, width), Image.Resampling.LANCZOS)
    im.save(target / (name+'.webp'), quality=86, method=6)
for side in [128]:
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(assets/'moon.hdr'),'-vf',
                    f'scale={side}:-1:flags=area','-frames:v','1',str(target/f'moon{side}.hdr')],check=True)
# Same vertices and UVs at every tier. Keep the first and last frames exactly.
data = gzip.decompress((assets/'detail/ribbon.bin').read_bytes())
head = np.frombuffer(data, '<u2', 11).copy()
samples = np.frombuffer(data,'<i2',offset=22).reshape(129,-1).cumsum(axis=0,dtype='<i2')[::8]
head[:2] = [4, len(samples)]
samples[1:] = np.diff(samples,axis=0)
(target/'folds.bin').write_bytes(gzip.compress(head.tobytes()+samples.tobytes(),mtime=0))
