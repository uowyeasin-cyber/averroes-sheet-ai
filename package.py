from zipfile import ZipFile,ZIP_DEFLATED
from pathlib import Path
import json
manifest={"name":"Averroes Sheet AI","version":"3.0.1","manifest_version":3,"minimum_chrome_version":"116","permissions":["sidePanel","identity","identity.email"],"action":{"default_title":"Open Sheet AI"},"content_security_policy":{"extension_pages":"script-src 'self' 'wasm-unsafe-eval'; object-src 'self'"},"side_panel":{"default_path":"index.html"},"background":{"service_worker":"worker.js"}}
guide="""Averroes Sheet AI · 3.0.1 · Laptop test build
Open START.html after extracting all files. The web edition supports optional provider credentials. No credentials or personal workbooks are included in this ZIP.
Use Settings > Sync workspace on the hosted site or installed web app. Check the cloud version, then select which copy to use. On trusted devices enable device saving to resume sync. Offline files and the Excel pane use local data.
Voice: choose Auto on the HTTPS site for local mixed speech transcription (initial download about 100 MB). Pause to finish or tap the mic again. EN / Bangla use live browser dictation where available. Cancel always discards the active recording.
Photos on the site or Chrome extension open in Review photo. Check the language and use Detailed scan for small print. Confirm the transaction or preview a table before applying. Dictation requires review. Settings > Voice & photos controls input languages.
For reporting open Test-Ledger.csv and apply, then choose Business overview. Expected net sales USD 280, profit USD 60 and margin 21.4%. Use Hour only when a time is recorded. Tab accepts typing suggestions and Escape dismisses them.
Business overview > Prepare update > Choose audience, tone, language. Check the draft and use Open WhatsApp, then choose the recipient. No automatic external sending. For a saved ledger, Schedule report prepares a one-time or monthly summary while the app is running. Reports are under Reminders & tasks. Do not send sample data as real results.
Reminders & tasks: choose a delay or local date and time. Keep this workspace open and active on one device. Automatic commands apply only to an unchanged local workbook. If late by over one minute, review manually. Schedules are excluded from backups.
Extract first. Open Offline/index.html in a desktop browser to test spreadsheet creation. Keep the files together.
Chrome side panel: with workplace approval go to chrome://extensions, enable Developer mode, choose Load unpacked and select Chrome. Pin the extension and click its icon. The extension asks for Chrome identity and email to offer local profile selection. No access to inbox, websites or Microsoft files. Use My profile > Use Google profile in Chrome when signed in to Chrome. This selects a local profile, not a secure account or cloud backup. Only use trusted devices.
Try a sheet > Apply changes > type Set D2 to 15 > Send > Apply changes > Excel. Or paste rows with a header. Use Shift+Enter to enter more lines. Use the clock icon to review history. Use new chat for a different file. Click a cell to correct it. Source files remain untouched. Copy table and paste into Excel Online, or download the workbook.
Test data only. Limits: one worksheet, values only, 2000 data rows, 60 columns, 500 KB of parsed cell data. XLSX, CSV, TSV and text; simple receipt OCR on hosted site and extension only. Do not use files from untrusted sources. Voice depends on browser permissions, language and speech service. General chat needs a configured model. Access & storage > Allow saving keeps drafts and history in your browser. Without this, closing or refreshing clears session changes. Settings > Greeting language follows your chat by default. Cloud backup requires the signed-in hosted website. JSON backups contain your data in plain text. Older receipt demo has separate storage and sample rows.
"""
import hashlib
digest=hashlib.sha256(Path('worker/index.mjs').read_bytes())
for item in sorted(Path('frontend').rglob('*')):
 if item.is_file() and item.name not in ('SheetAI.zip','release.js'):
  digest.update(str(item).encode());digest.update(item.read_bytes())
Path('frontend/release.js').write_text('const sheetRelease="'+digest.hexdigest()[:24]+'"')
with ZipFile('frontend/SheetAI.zip','w',ZIP_DEFLATED) as z:
 for folder in ['Chrome','Offline']:
  for f in Path('frontend').rglob('*'):
   if f.is_file() and not(folder=='Offline' and f.suffix=='.mjs' and f.parent.name=='readers') and f.suffix!='.zip' and not(folder=='Offline' and f.parent.name=='ocr' and f.name not in ['tesseract.min.js','LICENSE.md','tesseract.min.js.LICENSE.txt']):z.write(f,folder+'/'+str(f.relative_to('frontend')))
 z.writestr('Chrome/manifest.json',json.dumps(manifest,indent=2))
 z.writestr('Chrome/worker.js','chrome.sidePanel.setPanelBehavior({openPanelOnActionClick:true}).catch(console.error)')
 for f in Path('Excel').glob('*'):
  if f.is_file():z.write(f,str(f))
 z.write('START.html','START.html')
 z.writestr('README.txt','For the Excel add-in see Excel/README.txt. In chat say Open Excel or use Receipts → Excel.\n'+guide)
 z.writestr('Test-Ledger.csv','Date,Company,Sales,Cost,Expenses,Refunds,Time\r\n2026-12-01,Harbor Foods,200,90,10,20,10:00\r\n2026-12-02,Cedar Market,100,120,0,0,11:30\r\n')
 z.writestr('Test-Sales.csv','Product,Quantity,Amount\r\nCoffee,2,8.50\r\nTea,3,9.00\r\n')
with ZipFile('frontend/SheetAI.zip') as z:assert not z.testzip()
