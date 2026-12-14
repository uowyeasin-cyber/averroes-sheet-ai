const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const types={png:'image/png',js:'text/javascript',mjs:'text/javascript',html:'text/html; charset=utf-8',webmanifest:'application/manifest+json',css:'text/css',gz:'application/gzip',txt:'text/plain'}
const root=path.join(__dirname,'app')
const port=37481
const url='http://127.0.0.1:'+port
http.createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:'+port||!['GET','HEAD'].includes(req.method)||!/^\/(?:(?:ocr|speech|readers)\/)?[\w.-]*$/.test(req.url)){res.writeHead(403);return res.end()}
 const file=path.join(root,req.url==='/'?'index.html':req.url)
 const mime=types[path.extname(file).slice(1)]
 if(!mime||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',mime);res.setHeader('Cache-Control','no-cache')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('X-Frame-Options','DENY')
 fs.createReadStream(file).pipe(res)
}).listen(port,'127.0.0.1',()=>{
 console.log('Sheet AI is ready at '+url+'  |  Stop with Ctrl+C')
 if(process.platform==='win32')require('node:child_process').spawn('explorer.exe',[url],{stdio:'ignore'}).on('error',()=>{})
})
