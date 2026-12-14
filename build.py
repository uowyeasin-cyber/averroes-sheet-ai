from pathlib import Path
import json,base64,zipfile,mimetypes,struct,shutil
dest=Path('dist/server')
dest.mkdir(exist_ok=True,parents=True)
Path('dist/.openai').mkdir(exist_ok=True)
shutil.copy('.openai/hosting.json','dist/.openai/hosting.json')
body=Path('frontend/SheetAI.zip').read_bytes()
files={}
with zipfile.ZipFile('frontend/SheetAI.zip') as z:
 for f in z.infolist():
  if f.filename.startswith('Chrome/') and f.filename not in ['Chrome/manifest.json','Chrome/worker.js']:
   off=f.header_offset
   a,b=struct.unpack_from('<HH',body,off+26)
   assert f.compress_type==8
   files['/'+f.filename[7:]]=[off+30+a+b,f.compress_size,mimetypes.guess_type(f.filename)[0] or 'application/octet-stream',f.CRC,f.file_size]
(dest/'index.js').write_text(Path('worker/index.mjs').read_text()+'\nconst files='+json.dumps(files)+',length='+str(len(body))+',payload="'+base64.b64encode(body).decode()+'"\n')
