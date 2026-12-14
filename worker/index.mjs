export default {
 async fetch(req,env){
 const path=new URL(req.url).pathname
 if(path==='/api/plan')return infer(req)
 if(path==='/api/voice')return voiceAPI(req)
 if(path!=='/api/workspace'&&path!=='/api/sync'){
 const uid=req.headers.get('oai-authenticated-user-id')
 const page=path==='/'||path==='/index.html'
 if(!uid&&page)return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sheet AI · Sign in</title><style>body{margin:0;background:#121214;color:white;font:17px/1.55 system-ui;display:grid;place-items:center;min-height:100dvh}main{max-width:410px;margin:28px}h1{font-size:42px;letter-spacing:-2px;margin:12px 0}p,small{color:#c3c3cb}a{display:block;text-align:center;color:#101513;background:#fff;border-radius:24px;padding:12px;margin:24px 0;text-decoration:none;font-weight:600}b{color:#8ce6be}</style><main><b>Averroes · Sheet AI</b><h1>Your workspace</h1><p>Review receipts, edit spreadsheets and track sales. Sign in with your own account to get started.</p><a target="_top" href="/signin-with-chatgpt?return_to=/">Continue with ChatGPT</a><small>New here? Create an account with your email during sign-in. Cloud sync is optional.</small></main></html>`,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private, no-store'}})
 if(!uid&&!['/app.webmanifest','/icon192.png','/icon512.png'].includes(path))return new Response(null,{status:401})
 const out=asset(path,req)
 if(!page||req.method==='HEAD')return out
 const tag=encodeURIComponent(uid),mail=encodeURIComponent(req.headers.get('oai-authenticated-user-email')||'')
 return new Response((await out.text()).replace('<title>',()=>'<meta name="sheet-user" content="'+tag+'" data-email="'+mail+'"><title>'),{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private, no-store'}})
 }
 const id=req.headers.get('oai-authenticated-user-id')
 const respond=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
 if(!id)return respond({},401)
 if(req.headers.get('X-Sheet-Action')!=='workspace'||req.headers.get('sec-fetch-site')==='cross-site')return respond({},403)
 const sync=path==='/api/sync'
 if((sync||req.headers.has('X-Account'))&&req.headers.get('X-Account')!==encodeURIComponent(id))return respond({},403)
 const key=(sync?'sync/':'workspaces/')+encodeURIComponent(id)+'.json'
 if(req.method==='GET'){
 const known=sync&&req.headers.get('X-Known-Version')
 if(known&&env.BACKUPS.head&&(await env.BACKUPS.head(key))?.etag===known)return new Response(null,{status:304,headers:{'Cache-Control':'private, no-store'}})
 let obj=await env.BACKUPS.get(key)
 return obj?new Response(obj.body,{headers:{...(sync?{'X-Version':obj.etag}:{}),'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}}):respond({},404)
 }
 if(!sync&&req.method==='DELETE'){await env.BACKUPS.delete(key);return respond({ok:true})}
 if(req.method!=='PUT')return respond({},405)
 if(+req.headers.get('content-length')>8000000)return respond({},413)
 let buf=await req.arrayBuffer()
 if(buf.byteLength>8000000)return respond({},413)
 try{let data=JSON.parse(new TextDecoder().decode(buf));if(data.schema!==1||!Array.isArray(data.workspace.chats))return respond({},400)}catch{return respond({},400)}
 if(sync){
 const rev=req.headers.get('X-Version')
 if(!rev)return respond({},428)
 const saved=await env.BACKUPS.put(key,buf,{onlyIf:rev==='new'?{etagDoesNotMatch:'*'}:{etagMatches:rev}})
 return saved?respond({version:saved.etag}):respond({},409)
 }
 await env.BACKUPS.put(key,buf)
 return respond({ok:true})
 }
}
function asset(path,req){
 const name=path==='/'?'/index.html':path,zip=name==='/SheetAI.zip'
 if(!zip&&!Object.hasOwn(files,name))return new Response('Not found',{status:404})
 const headers={'Content-Type':zip?'application/zip':files[name][2],'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-cache'}
 if(name.startsWith('/ocr/'))headers['Cache-Control']='private, max-age=86400'
 if(req.method==='HEAD')return new Response(null,{headers})
 if(zip){headers['Content-Disposition']='attachment; filename="SheetAI.zip"';return new Response(bytes(0,length),{headers})}
 let [offset,len,mime,crc,size]=files[name],data=bytes(offset,len)
 const footer=new Uint8Array(8),view=new DataView(footer.buffer);view.setUint32(0,crc,true);view.setUint32(4,size,true)
 let gz=new Uint8Array(len+18);gz.set([31,139,8,0,0,0,0,0,0,3]);gz.set(data,10);gz.set(footer,len+10)
 return new Response(new Response(gz).body.pipeThrough(new DecompressionStream('gzip')),{headers})
}
function bytes(start,len){
 const first=Math.floor(start/3)
 const bin=atob(payload.slice(first*4,Math.ceil((start+len)/3)*4))
 const out=new Uint8Array(len)
 for(let i=0;i<len;i++)out[i]=bin.charCodeAt(i+start%3)
 return out
}

const providers={
 openai:'https://api.openai.com/v1',
 google:'https://generativelanguage.googleapis.com/v1beta/openai',
 openrouter:'https://openrouter.ai/api/v1',
 anthropic:'https://api.anthropic.com/v1',
 groq:'https://api.groq.com/openai/v1',
 mistral:'https://api.mistral.ai/v1',
 deepseek:'https://api.deepseek.com/v1',
 together:'https://api.together.xyz/v1',
 xai:'https://api.x.ai/v1',
 cerebras:'https://api.cerebras.ai/v1'
}
export async function infer(req,byok=false){
 const reply=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}})
 if(req.method!=='POST'||(!byok&&!req.headers.get('oai-authenticated-user-id'))||req.headers.get('X-Sheet-Action')!=='plan'||req.headers.get('origin')!==new URL(req.url).origin)return reply({},403)
 const size=Number(req.headers.get('content-length'))
 if(!size||size>66000)return reply({},413)
 try{
 const {provider,token,model,messages,discover,stream}=await req.json()
 if(!Object.hasOwn(providers,provider)||typeof token!=='string'||!/^[!-~]{5,1024}$/.test(token))return reply({},400)
 const headers={'Content-Type':'application/json',Authorization:'Bearer '+token}
 if(provider==='anthropic'&&discover){delete headers.Authorization;headers['x-api-key']=token;headers['anthropic-version']='2023-06-01'}
 if(!discover&&(!/^[\w./:@-]{1,150}$/.test(model)||!Array.isArray(messages)||messages.length!==2||messages.some((m,i)=>m.role!==['system','user'][i]||typeof m.content!=='string'||m.content.length>13000)))return reply({},400)
 const body=discover?undefined:JSON.stringify({model,...(stream===true?{stream:true}:{}),messages:messages.map(({role,content})=>({role,content})),...(provider==='openai'?{max_completion_tokens:1200}:{max_tokens:750})})
 const r=await fetch(providers[provider]+(discover?'/models':'/chat/completions'),{method:discover?'GET':'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(30000)})
 if(!r.ok)return reply({},[400,401,402,403,404,429].includes(r.status)?r.status:502)
 if(!discover&&stream===true&&r.headers.get('content-type')?.includes('text/event-stream'))return new Response(r.body,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-store, no-transform'}})
 const answer=await r.json()
 if(discover)return reply({models:(answer.data||[]).map(x=>x.id).filter(x=>typeof x==='string'&&/^[\w./:@-]{1,150}$/.test(x)).slice(0,2000)})
 if(answer.choices?.[0]?.finish_reason&&answer.choices[0].finish_reason!=='stop')return reply({},422)
 const text=answer.choices?.[0]?.message?.content
 if(typeof text!=='string'||text.length>12000)return reply({},422)
 return reply({text})
 }catch{return reply({},502)}
}
async function voiceAPI(req){
 const response=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
 if(req.method!=='POST'||!req.headers.get('oai-authenticated-user-id')||req.headers.get('X-Sheet-Action')!=='transcribe'||req.headers.get('origin')!==new URL(req.url).origin)return response({},403)
 const size=Number(req.headers.get('content-length'))
 if(!size||size>12500000)return response({},413)
 try{
 const form=await req.formData(),provider=form.get('provider'),token=form.get('token'),clip=form.get('file')
 if(!['openai','groq'].includes(provider)||typeof token!=='string'||!/^[!-~]{5,1024}$/.test(token)||!clip?.size||!/^audio\/(webm|mp4|ogg|mpeg|wav)/.test(clip.type))return response({},400)
 const out=new FormData()
 out.set('model',provider==='groq'?'whisper-large-v3':'gpt-transcribe')
 out.set('file',clip,'voice.'+({mp4:'m4a',mpeg:'mp3'}[clip.type.split('/')[1].split(';')[0]]||clip.type.split('/')[1].split(';')[0]))
 const upstream=await fetch(providers[provider]+'/audio/transcriptions',{method:'POST',body:out,headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(90000)})
 if(!upstream.ok)return response({},[400,401,403,429].includes(upstream.status)?upstream.status:502)
 const {text}=await upstream.json()
 return typeof text==='string'?response({text}):response({},422)
 }catch{return response({},502)}
}
