import worker from './dist/server/index.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const store=new Map(),env={BACKUPS:{get:k=>store.has(k)?{body:store.get(k)}:null,put:(k,v)=>store.set(k,v),delete:k=>store.delete(k)}}
const get=(id,method='GET',body)=>worker.fetch(new Request('https://test/api/workspace',{method,body,headers:{'X-Sheet-Action':'workspace','oai-authenticated-user-id':id}}),env)
let data=JSON.stringify({schema:1,workspace:{chats:[]}})
assert.equal((await get('')).status,401)
assert.equal((await get('a','PUT',data)).status,200)
assert.equal((await get('b')).status,404)
assert.equal(await (await get('a')).text(),data)
assert.equal((await get('a','DELETE')).status,200)
assert.equal((await get('a')).status,404)
for(let f of ['index.html','mixed.js','permissions.js','review.js','speech/worker.mjs','speech/detect.mjs','speech/transformers.min.js','speech/ort-wasm-simd-threaded.jsep.mjs','access.js','desk.js','dashboard.js','report.js','suggest.js','desk.css','SheetAI.zip','ocr/eng.traineddata.gz','exceljs.min.js']){
 const resp=await worker.fetch(new Request('https://test/'+f,{headers:{'oai-authenticated-user-id':'a'}}),env)
 if(f==="index.html"){assert((await resp.text()).includes('name="sheet-user" content="a"'));continue}
 assert.equal(Buffer.compare(Buffer.from(await resp.arrayBuffer()),fs.readFileSync('frontend/'+f)),0)
}
console.log('6 mock storage and 17 asset tests passed')
const landing=await worker.fetch(new Request('https://test/'),env)
assert.match(await landing.text(),/signin-with-chatgpt/)
assert.equal((await worker.fetch(new Request('https://test/SheetAI.zip'),env)).status,401)
let rev=0
env.BACKUPS.put=(k,v,{onlyIf})=>{
 let old=store.get(k)
 if(onlyIf.etagDoesNotMatch==='*'?!!old:onlyIf.etagMatches!==old?.etag)return null
 let obj={body:v,etag:String(++rev)};store.set(k,obj);return obj
}
env.BACKUPS.get=k=>store.get(k)
const sync=(id,version,owner=id)=>worker.fetch(new Request('https://test/api/sync',{headers:{'oai-authenticated-user-id':id,'X-Account':owner,'X-Sheet-Action':'workspace','X-Version':version||''},method:version?'PUT':'GET',body:version?data:undefined}),env)
assert.equal((await sync('')).status,401)
assert.equal((await sync('a','new','b')).status,403)
assert.equal((await sync('a','new')).status,200)
assert.equal((await sync('b')).status,404)
assert.equal((await sync('a','new')).status,409)
const saved=await sync('a')
assert.equal(await saved.text(),data)
const version=saved.headers.get('X-Version')
assert.equal((await sync('a',version)).status,200)
assert.equal((await sync('a',version)).status,409)
console.log('Account isolation, sign-in and stale write protection passed')
env.BACKUPS.head=env.BACKUPS.get
const current=await sync('a')
const checkCurrent=await worker.fetch(new Request('https://test/api/sync',{headers:{'oai-authenticated-user-id':'a','X-Account':'a','X-Sheet-Action':'workspace','X-Known-Version':current.headers.get('X-Version')}}),env)
assert.equal(checkCurrent.status,304)
