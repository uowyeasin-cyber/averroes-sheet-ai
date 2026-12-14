const https=require('node:https'),fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../Chrome')
const types={'.png':'image/png','.css':'text/css','.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.gz':'application/gzip'}
function serve(req,res){
 if(req.headers.host!=='localhost:3443'||!/^\/((ocr|readers|speech)\/)?[\w.-]+$/.test(req.url)||!['GET','HEAD'].includes(req.method)){res.writeHead(403);return res.end()}
 const file=path.join(root,req.url==='/pane.html'?'index.html':req.url)
 const mime=types[path.extname(file)]
 if(!mime||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',mime)
 res.setHeader('X-Content-Type-Options','nosniff')
 if(req.url==='/pane.html')return res.end(fs.readFileSync(file,'utf8').replace('<title>','<script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script><title>'))
 fs.createReadStream(file).pipe(res)
}
if(require.main===module)require('office-addin-dev-certs').getHttpsServerOptions().then(opts=>https.createServer(opts,serve).listen(3443,'127.0.0.1',()=>console.log('Sheet AI ready. Keep this window open. In Excel upload SheetAI.xml.')))
module.exports=serve
