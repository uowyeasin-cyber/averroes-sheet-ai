import fs from 'node:fs'
import {createHash} from 'node:crypto'
const output='public/'
const base='https://'+(process.env.VERCEL_PROJECT_PRODUCTION_URL||'averroes-sheet-ai.vercel.app')
const read=f=>fs.readFileSync(f,'utf8')
const write=(f,s)=>fs.writeFileSync(output+f,s)
fs.cpSync('frontend',output,{recursive:true,filter:f=>!f.endsWith('.zip')})
// Only public OAuth client IDs may be embedded in the app.
const ms=process.env.SHEET_MICROSOFT_CLIENT_ID||'',google=process.env.SHEET_GOOGLE_CLIENT_ID||''
if(ms&&!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(ms))throw Error('Invalid Microsoft client ID')
if(google&&!/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(google))throw Error('Invalid Google client ID')
if(ms){
 const {execFileSync}=await import('node:child_process')
 execFileSync('npm',['install','--no-save','--no-package-lock','--ignore-scripts','--no-audit','--no-fund','@azure/msal-browser@4.25.1','esbuild@0.25.12'])
 const {buildSync}=await import('esbuild')
 buildSync({stdin:{contents:'export * from "@azure/msal-browser"',resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'msal',outfile:'public/msal.js',minify:true})
 write('auth-return.html','<!doctype html><title>Signing in</title>')
}
const html=read('frontend/index.html')
 .replace('<title>','<meta name="sheet-microsoft" content="'+ms+'"><meta name="sheet-google" content="'+google+'"><title>')
 .replace('<title>', '<meta name="sheet-local-web" content="1"><title>')
 .replace('<button data-a="shareApp"', '<a href="SheetAI.xml" download style="color:inherit;padding:12px">Download Excel add-in</a><a href="SheetAI-local.zip" download style="color:inherit;padding:12px">Download local app</a><a target="_blank" rel="noopener" href="https://averroes-sheet-ai-ya7.brightgeode2048.chatgpt.site/" style="color:inherit;padding:12px">Cloud workspace ↗</a><button hidden data-a="shareApp"')
write('index.html',html)
write('pane.html',html.replace('<title>','<script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script><title>'))
write('SheetAI.xml',read('Excel/SheetAI.xml').replaceAll('https://localhost:3443',base).replace('3.0.1.0','3.1.0.0'))
write('assistant.js',read('frontend/assistant.js').replace('!hostedKit()','true').replace('AI models','Free AI').replace('Qwen 2.5 · On device','Qwen 2.5 · Free on this device'))
write('updates.js',read('frontend/updates.js').replace('if(identity&&hostedKit())','if(location.protocol==="https:")'))
write('connect.js',read('frontend/connect.js').replace(/<b>Excel add-in · Test setup<\/b><p>.*?<\/p>/,'<a href="SheetAI.xml" download>Download Excel add-in</a><p>Excel Online → Home → Add-ins → More Settings → Upload My Add-in. Select SheetAI.xml. Your organization must allow custom add-ins.</p>'))
const hash=createHash('sha256').update(html)
for(const f of fs.readdirSync('frontend',{recursive:true}).sort())if(!f.endsWith('.zip')&&fs.statSync('frontend/'+f).isFile())hash.update(fs.readFileSync('frontend/'+f))
for(const f of ['publish.mjs','worker/index.mjs','local.cjs','Excel/SheetAI.xml'])hash.update(fs.readFileSync(f))
write('release.js','const sheetRelease="'+hash.digest('hex').slice(0,24)+'"')
if(!read(output+'pane.html').includes('office.js')||read(output+'SheetAI.xml').includes('localhost'))throw Error('Invalid hosted manifest')
import {createRequire} from 'node:module'
const {zipSync,strToU8}=createRequire(import.meta.url)('./frontend/readers/fflate.js')
const entries={
 'local.cjs':strToU8(read('local.cjs')),
 'Start.cmd':strToU8('@echo off\r\ncd /d "%~dp0"\r\nnode local.cjs\r\npause\r\n'),
 'README.txt':strToU8('Sheet AI | Free device edition\nExtract the whole folder. Install Node.js LTS if needed. On Windows open Start.cmd. Other systems run node local.cjs and visit http://127.0.0.1:37481 in a browser. Close the terminal to stop.\nUse only with permission on a trusted device. No account separation within one browser profile. Save and back up your work before clearing browser data. No cloud sync. Local models download on first use. Browser dictation can use a remote speech service. Check OCR and calculations. Local copies need a fresh download for updates.\n')
}
for(const f of fs.readdirSync(output,{recursive:true})){
 if(!fs.statSync(output+f).isFile()||['pane.html','SheetAI.xml','SheetAI-local.zip','auth-return.html','msal.js'].includes(f))continue
 let data=fs.readFileSync(output+f)
 if(f==='index.html')data=strToU8(data.toString().replace(/<meta name="sheet-(?:google|microsoft)"[^>]*>/g,'').replace(/<a href="SheetAI.xml".*?<button hidden data-a="shareApp"/,'<button hidden data-a="shareApp"'))
 if(f==='mixed.js')data=strToU8(data.toString().replace("location.protocol==='https:'","window.isSecureContext"))
 if(f==='connect.js')data=strToU8(data.toString().replace(/<meta name="sheet-(?:google|microsoft)"[^>]*>/g,'').replace(/<a href="SheetAI.xml".*?<\/p>/,'<p>Use Export to save an Excel file. The local edition runs separately from Excel.</p>'))
 entries['app/'+f]=data
}
fs.writeFileSync(output+'SheetAI-local.zip',zipSync(entries,{level:5}))

// Only the public device edition gets an offline shell. Never cache APIs or personal data.
const assets=['/','/index.html','/desk.css','/app.webmanifest','/icon192.png','/icon512.png',...Array.from(html.matchAll(/<script src="([^"]+)"/g),m=>'/'+m[1]).filter(f=>f!=='/release.js')]
write('device-sw.js',`
const version='sheet-public-'+${JSON.stringify(read(output+"release.js").split('"')[1])}
const paths=${JSON.stringify(assets)}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll(paths.map(path=>new Request(path,{cache:'reload',credentials:'omit'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('sheet-public-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==location.origin||url.search||!paths.includes(url.pathname))return
 event.respondWith(fetch(req).catch(async()=>await (await caches.open(version)).match(url.pathname)||Response.error()))
})
`)
