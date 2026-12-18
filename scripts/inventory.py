"""Compare public release files with the first Chrome network trace. Do not export raw HAR."""
from pathlib import Path
from PIL import Image
import csv
import json
import hashlib
import mimetypes
from urllib.parse import urlsplit

out=Path('artifacts/performance')
for name,root in [('baseline',Path('.work/before/dist')),('github',Path('.work/gh-site'))]:
    trace=json.loads(Path(f'.work/{name}.har').read_text(encoding='utf8'))
    requests={}
    for entry in trace['log']['entries']:
        path=urlsplit(entry['request']['url']).path.lstrip('/') or 'index.html'
        requests.setdefault(path,entry)
    manifest=json.loads((root/'manifest.json').read_text()) if name=='github' else {}
    tiers=manifest.get('profiles',{})
    lookup={a['url']:k for k,a in manifest.get('assets',{}).items()}
    with (out/(name+'-inventory.csv')).open('w',newline='',encoding='utf8') as f:
        w=csv.writer(f)
        w.writerow(['path','bytes','sha256','mime','format','phase','requestedAt','cache','estimatedRGBA8','source','visibility'])
        for file in sorted(root.rglob('*')):
            if not file.is_file():continue
            path=file.relative_to(root).as_posix()
            logical=lookup.get(path,path)
            hit=requests.get(path,{})
            response=hit.get('response',{})
            types={h['name'].lower():h['value'] for h in response.get('headers',[])}
            stage=' + '.join(k for k,p in tiers.items() if logical in p) or ('shell' if path.startswith('assets/') or path in ['index.html','star.svg','horizon.webp'] else 'optional')
            if name=='baseline':stage='observed' if hit else 'not observed'
            mem=''
            if file.suffix in ['.webp','.png','.jpg']:
                im=Image.open(file)
                mem=im.width*im.height*4
            license='THIRD_PARTY_NOTICES.md'
            if logical.endswith('.glb') and ('alpine' in logical or 'intro/' in logical):license='Copernicus DEM; CC0 maps'
            if logical.endswith('.mp3'):license='licenses/Soundtrack.txt'
            w.writerow([logical,file.stat().st_size,hashlib.sha256(file.read_bytes()).hexdigest(),
                types.get('content-type',mimetypes.guess_type(path)[0]),file.suffix,stage,hit.get('startedDateTime',''),
                types.get('cache-control',''),mem,license,'public'])
