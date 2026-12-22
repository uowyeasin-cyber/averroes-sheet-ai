import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import server from './dist/server/index.js'
const js=name=>fs.readFileSync('frontend/'+name+'.js','utf8')
const desk=js('desk')
const cx=vm.createContext({TextDecoder,structuredClone,assert,esc:String,button:()=>''})
for(const n of ['engine','dashboard','assistant'])vm.runInContext(js(n),cx)
vm.runInContext(desk.slice(desk.indexOf('function grid('),desk.indexOf('function draw(')),cx)
vm.runInContext(String.raw`
const sheet={name:'Store',data:[['Date','Sales'],['Mon','10.50'],['Tue','22'],['Wed','2.15']]}
const action=s=>makePlan(sheet,directPlan(s))
assert.equal(action('Sort by Sales highest first').data[1][0],'Tue')
assert.equal(action('sort by sales ascending').data[1][0],'Wed')
assert.equal(action('Change the value in cell C2 to 25').data[1][2],'25')
assert.equal(sheet.data[1].length,2)
assert.equal(action('total sales').answer,'Sales · total · 34.65 (3 rows)')
assert.equal(action('Sales মোট কত').answer,'Sales · total · 34.65 (3 rows)')
assert.equal(action('গড় Sales').answer,'Sales · average · 11.55 (3 rows)')
assert.equal(action('maximum Sales').answer,'Sales · max · 22.00 (3 rows)')
assert.equal(makePlan(sheet,{op:'modify',cell:'C2',value:25}).data[1][2],'25')
assert.equal(makePlan(sheet,{op:'append',values:['Thu',30]}).data.length,5)
assert.equal(makePlan(null,{op:'create',name:'A',headers:['ID']}).name,'A')
assert.throws(()=>makePlan(sheet,{op:'set',cell:'A1',value:'=1+1'}))
assert.throws(()=>makePlan(sheet,{op:'create',name:'erase',headers:['test']}))
assert.throws(()=>makePlan(sheet,{op:'delete'}))
assert.throws(()=>makePlan(sheet,{op:'set',cell:'A9999',value:3}))
const big={data:Array.from({length:2001},(_,i)=>Array(60).fill(String(i)))}
assert.equal((grid(big).match(/<td/g)||[]).length,3060)
assert(grid(big,null,39).includes('data-id="59,2000"'))
assert(!grid(big,null,39).includes('data-id="59,1"'))
assert.equal(grid(sheet).match(/<td/g).length,8)
`,cx)
const providers=vm.runInContext('Object.keys(aiProviders)',cx)
const request=async(data,origin='https://test')=>{
 let body=JSON.stringify(data)
 return server.fetch(new Request('https://test/api/plan',{method:'POST',headers:{origin,'content-length':String(Buffer.byteLength(body)),'oai-authenticated-user-id':'test','X-Sheet-Action':'plan'},body}),{})
}
let calls=0
globalThis.fetch=async(url,options)=>{
 assert(url.startsWith('https://'))
 assert.equal(options.redirect,'error')
 assert(!url.includes('dummy-token'))
 calls++
 if(url.endsWith('/models'))return Response.json({data:[{id:'chat-v1'}]})
 assert.equal(JSON.parse(options.body).messages.length,2)
 return Response.json({choices:[{message:{content:'{"op":"total","column":"Sales"}'}}]})
}
for(let provider of providers){
 let base={provider,token:'dummy-token'}
 assert.deepEqual((await (await request({...base,discover:true})).json()).models,['chat-v1'])
 let r=await request({...base,model:'test',messages:[{role:'system',content:'plan'},{role:'user',content:'total'}]})
 assert.equal(JSON.parse((await r.json()).text).op,'total')
}
assert.equal((await request({provider:'unknown',token:'dummy-token'})).status,400)
assert.equal((await request({},'https://other')).status,403)
assert.equal(calls,20)
for(let name of ['conversation.js','readers/pdf.min.mjs','assistant.js','speech/planner.mjs','connect.js','index.html','desk.js']){
 let r=await server.fetch(new Request('https://test/'+name,{headers:{'oai-authenticated-user-id':'a'}}),{})
 assert.equal((await r.text()).replace('<meta name="sheet-user" content="a" data-email="">',''),fs.readFileSync('frontend/'+name,'utf8'))
}
console.log('Plan safety, bilingual commands, paging, 10 mock provider adapters and deployed asset checks passed')
const elements={}
const el=id=>elements[id]??={value:'',hidden:false,style:{},classList:{toggle(){},remove(){}},addEventListener(){},replaceChildren(){},focus(){},showModal(){},close(){}}
const html=fs.readFileSync('frontend/index.html','utf8')
const harness=vm.createContext({assert,console,structuredClone,clearInterval(){},clearTimeout(){},setInterval(){},setTimeout(){},location:{hostname:'example.chatgpt.site',protocol:'https:'},document:{body:el('body'),getElementById:el,querySelectorAll:()=>[],addEventListener(){}},window:{addEventListener(){}}})
for(const [,name] of html.matchAll(/script src="([^"]+)"/g))if(!name.includes('min.js'))vm.runInContext(fs.readFileSync('frontend/'+name,'utf8'),harness)
await new Promise(r=>setImmediate(r))
vm.runInContext(`
assert.equal(chat().name,'New chat')
assistantSession={provider:'local'}
draft('make an excel sheet');send()
assert.equal(chat().pending.b.name,'Workbook')
assert.equal(aiBusy,null)
chat().pending=null;assistantSession=null
assert.equal(instantSheet('আমাকে একটা এক্সেল শিট বানিয়ে দাও').name,'Workbook')
assert.equal(instantSheet('make an inventory sheet').name,'Inventory')
assert(!instantSheet('do not make an excel sheet'))
assert.equal(speechDraft('make an excellent sheet'),'make an Excel sheet')
assert.equal(speechDraft('একটা এক্সিলেন্ট শীট বানাও'),'একটা এক্সেল শিট বানাও')
assert.equal(speechDraft('Set B2 to excellent sheet'),'Set B2 to excellent sheet')
assert.equal(speechDraft('excellent work'),'excellent work')
assert.equal(instantSheet('make an excel sheet with columns Name,Sales'),undefined)

draft("এখানে কী করা যাবে");send();assert.equal($('clarify').hidden,false);assert(!chat().pending)
draft('Create Sales with columns Date,Amount');send();assert.equal(chat().pending.b.name,'Sales')
`,harness)
console.log('Startup, clarification and preview checks passed')
for(const provider of ['groq','openai']){
 globalThis.fetch=async (url,o)=>{
 assert.equal(url,provider==='groq'?'https://api.groq.com/openai/v1/audio/transcriptions':'https://api.openai.com/v1/audio/transcriptions')
 assert.equal(o.body.get('model'),provider==='groq'?'whisper-large-v3':'gpt-transcribe')
 assert.equal(o.body.get('token'),null)
 return Response.json({text:'আজকের sales কত?'})
 }
 const form=new FormData()
 form.set('provider',provider);form.set('token','dummy-token');form.set('file',new Blob(['sample'],{type:'audio/webm'}),'sample.webm')
 const req=new Request('https://test/api/voice',{method:'POST',body:form,headers:{'content-length':'480','X-Sheet-Action':'transcribe',origin:'https://test','oai-authenticated-user-id':'test'}})
 const res=await server.fetch(req,{})
 assert.equal((await res.json()).text,'আজকের sales কত?')
}
console.log('Two mock transcription integrations passed')
vm.runInContext(String.raw`
chat().pending=null
draft('Alice: I need 2 boxes, tomorrow\nJohn: Can you send the invoice, please?')
send()
assert(!chat().pending)
assert.equal(chatSources.get(chat()).name,'Pasted text')
assert.equal($('sourceBadge').hidden,false)
assert.throws(()=>extractedTable({data:[['A'],['=1+1']]}))
assert.equal(extractedTable({data:[['Amount'],[22]]}).data[1][0],'22')
chatSources.delete(chat())
chat().versions=[{name:'Sales',data:[['Company','Sales'],['Sample','50.25']]}];chat().pos=0
draft('What is the total Sales?');send()
assert.match(chat().events.at(-1).label,/50.25/)
draft('how many rows?');send();assert.equal(chat().events.at(-1).text,'1 data row.')
assert.equal(question('এই লেখার অর্থ কী?'),true)
assert.equal(tableRequest('এটা থেকে একটা টেবিল তৈরি করো'),true)
`,harness)
console.log('Chat routing, question and attachment checks passed')
vm.runInContext(String.raw`
const store={data:[['Date','Company','Sales','Cost'],['2026-12-13','Tea Co','20','8'],['2026-12-14','Tea Co','30','9'],['2026-12-14','Coffee','40','20']]}
const calc=q=>quickMetric(q,store,new Date(2026,11,14))
const today=calc('আজকের মোট বিক্রি কত?')
assert.match(today.text,/70.00/)
lastMetric.set(store,today)
assert.match(calc('আর গতকাল?').text,/20.00/)
assert.match(calc("what is today's profit?").text,/Profit 41.00/)
assert.match(calc("total sales for Tea Co").text,/50.00/)
assert.match(calc("average sales this month").text,/30.00/)
assert.equal(calc('total sales excluding tea'),undefined)
assert.throws(()=>calc('total sales for nobody'))
assert.throws(()=>calc('sales on 2026-02-30'))
assert.equal(fastChoice('openai',['gpt-4-mini','gpt-5-mini']),'gpt-5-mini')
assert.equal(quickMetric('আর গতকাল?',{data:store.data}),undefined)
`,cx)
const readStream=vm.runInContext('readAnswerStream',cx)
const event='data: '+JSON.stringify({choices:[{delta:{content:'বাংলা'}}]})+'\r\n\r\n'
const bytes=new TextEncoder().encode(event+'data: [DONE]\n\n')
let partial
const stream=new ReadableStream({start(c){for(const byte of bytes)c.enqueue(Uint8Array.of(byte));c.close()}})
const result=await readStream(new Response(stream),v=>partial=v)
assert.equal(result.text,'বাংলা')
assert.equal(partial,result.text)
await assert.rejects(readStream(new Response(event),()=>{}),/interrupted/)
globalThis.fetch=async (url,opts)=>{
 assert.equal(JSON.parse(opts.body).stream,true)
 return new Response(event+'data: [DONE]\n\n',{headers:{'content-type':'text/event-stream'}})
}
const wire=await request({provider:'openai',token:'dummy-token',model:'test',stream:true,messages:[{role:'system',content:'answer'},{role:'user',content:'test'}]})
assert.equal((await readStream(wire,()=>{})).text,'বাংলা')
console.log('Filtered business questions, follow-ups, UTF-8 streaming and interruptions passed')
import {createRequire} from 'node:module'
harness.ExcelJS=createRequire(import.meta.url)('./frontend/exceljs.min.js')
const auditSheet=await vm.runInContext(String.raw`
(async()=>{
const list=Array.from({length:10},(_,i)=>receiptRead('West Market\nDate 2026-12-'+(10+i)+'\nSubtotal $25.00\nTax $1.25\nTOTAL $26.25',96,'Photo '+i))
assert(list.every(x=>!x.flags.length))
assert(receiptIssues([list[0],list[0]])[1].includes('Possible duplicate'))
assert(receiptRead('X\nSubtotal 21\nTax 3\nTotal 25',87,'x').flags.some(x=>x.includes('differs')))
const sheet=receiptSheet(list)
assert.equal(sheet.data.length,11)
assert.equal(summary(ledger(sheet).records).spent,26250)
assert(!safeReload())
return sheet
})()
`,harness)
const exportTest=new Function("ExcelJS","sheet",["engine","dashboard","review","receipts"].map(js).join("\n")+"\nreturn writeBook(sheet)")
const auditBytes=await exportTest(harness.ExcelJS,structuredClone(auditSheet))
const wb=new harness.ExcelJS.Workbook()
await wb.xlsx.load(auditBytes)
assert.equal(wb.worksheets.length,2)
assert.equal(wb.worksheets[1].getCell('B2').value,262.5)
console.log('10 example receipt texts, duplicate and tax checks, Excel audit roundtrip passed')
vm.runInContext("state.chats=[fresh()];state.id=0;state.jobs=[];$('msg').value='';assert(safeReload());chat().text='draft';assert(!safeReload());chat().text='';chatSources.set(chat(),{text:'file'});assert(!safeReload())",harness)

harness.confirm=()=>true
await vm.runInContext(String.raw`
(async()=>{
 state.chats=[fresh()];state.id=0
 let n=0
 const oldRead=readOneFile
 readOneFile=async f=>{n++;return receiptRead('West Market\nDate 2026-12-'+(10+n)+'\nTOTAL $26.25',96,f.name)}
 intake(Array.from({length:10},(_,i)=>({name:'Photo '+i,type:'image/png',size:120})))
 assert.equal(n,0)
 draft('এই দশটা রিসিপ্ট দিয়ে একটা এক্সেল শিট তৈরি করো')
 await send()
 assert.equal(n,10);assert.equal(chat().pending.b.data.length,11)
 readOneFile=oldRead
 state.chats=[fresh()]
 assert.equal(inspectCells('চা কোথায় আছে?').term,'চা')
 assert.equal(inspectCells('B২ এ ২৫ বসাও').value,'25')
 assert.equal(inspectCells('What is in C2?').cell,'C2')
 assert.match(cellResults({term:'tea'},{name:'test',data:[['Tea']]},4,3),/D5/)
 let v=12,formula=false,mutate=false
 paneReady=true
 globalThis.Excel={run:async fn=>fn({sync:async()=>{},workbook:{worksheets:{getActiveWorksheet:()=>({name:'Store',id:1,load(){},getRange:()=>({load(){},columnIndex:1,rowIndex:1,rowCount:1,columnCount:1,text:[[String(v)]],formulas:[[formula?'=10+2':v]],get values(){return [[v]]},set values(a){v=a[0][0]}})})}}})}
 globalThis.confirm=()=>{if(mutate)v=38;return true}
 draft('Set B2 to 19');await send();assert.equal(v,19)
 draft('Undo Excel');await send();assert.equal(v,12)
 formula=true;draft('Set B2 to 19');await send();assert.equal(v,12)
 formula=false;mutate=true;draft('Set B2 to 19');await send();assert.equal(v,38)
})()
`,harness)
console.log('Deferred 10-photo command, live Excel edit, undo, conflict and formula protection passed with mocks')
harness.Blob=Blob;harness.TextEncoder=TextEncoder
await vm.runInContext(String.raw`
(async()=>{
 const drawn=[]
 document.createElement=()=>({getContext:()=>({fillRect(){},measureText:t=>({width:t.length*20}),fillText:t=>drawn.push(t)}),toBlob:fn=>fn(new Blob(['test']))})
 const pdf=await fullPDF('Test',Array.from({length:70},(_,i)=>'row '+i).join('\n'))
 assert.match(await pdf.text(),/\/Count 3 /);assert(drawn.includes('row 69'))
 paneReady=false;state.chats=[fresh()];state.id=0
 draft('Name,Price\nTea,4\nExcel');await send();assert.equal(chat().pending.b.data[1][0],'Tea')
})()
`,harness)
await vm.runInContext(String.raw`
(async()=>{
 const dest={name:'Sales',data:[['Vendor','Amount','Date'],['West','12','2026-12-01']]}
 const samples=[{file:'a',company:'West',total:'12',date:'2026-12-01',text:'West'},{file:'b',text:'Service: Repair\nCompany: East\nAmount: 19\nDate: 2026-12-02'}]
 const records=entryRows(samples)
 const {rows}=entryPreview(dest,records)
 assert(!rows[0].selected);assert(rows[1].selected)
 assert.equal(rows[1].values.join('|'),'East|19|2026-12-02')
 const updated=await commitEntries(dest,[rows[1].values])
 assert.equal(updated.data.length,3);assert.equal(dest.data.length,2)
 assert.equal(entryPreview({data:[['Work']]},records,'append to sheet, Service -> Work').rows[1].values[0],'Repair')
 assert.throws(()=>entryHeaders(['Company','Vendor']))
 chatSources.set(chat(),{items:samples})
 assert(entryIntent('আগের এক্সেল শিটে ডেটাগুলো এন্ট্রি করে দাও'))
 assert(!entryIntent('How can I append to the sheet?'))
 assert(entryIntent('Append to active sheet'))
 let wrote=null
 const live={...dest,live:true,x:1,y:2,id:'sales'}
 const used={load(){},columnCount:3,rowCount:2,rowIndex:2,columnIndex:1,text:structuredClone(dest.data)}
 const target={load(){},values:[['','','']],formulas:[['','','']]}
 globalThis.Excel={run:async fn=>fn({sync:async()=>{},workbook:{worksheets:{getActiveWorksheet:()=>({name:'Sales',id:'sales',load(){},getUsedRange:()=>used,getRangeByIndexes:(...a)=>{wrote=a.join(',');return target}})}}})}
 target.formulas[0][1]='=1+2'
 await assert.rejects(commitEntries(live,[rows[1].values]),/occupied/)
 target.formulas[0][1]='';used.text[1][0]='Changed'
 await assert.rejects(commitEntries(live,[rows[1].values]),/changed/)
 used.text[1][0]='West'
 await commitEntries(live,[['=1+2','19','2026-12-02']])
 assert.equal(wrote,'4,1,1,3')
 assert.equal(target.values[0][0],"'=1+2");assert.equal(target.values[0][1],19)
})()
`,harness)
console.log('Column mapping, duplicate exclusion, local copy, guarded Excel append and literal text checks passed')
await vm.runInContext(String.raw`
(async()=>{
 const b={name:'Store',data:[['Name','Count'],['Tea','2'],['Milk','5']]}
 const edit=s=>modifyLocal(b,rangePlan(rangeOrder(s))).data
 assert.equal(edit('Copy A2:A3 to A3')[3][0],'Milk')
 assert.equal(edit('A2 থেকে B3 D2 এ কপি করো')[2][4],'5')
 assert.equal(edit('Set B2:B3 to 18')[2][1],'18')
 assert.equal(edit('B2 থেকে B3 পর্যন্ত ৫০ বসাও')[1][1],'৫০')
 assert.equal(edit('Insert row 2')[2][0],'Tea')
 assert.equal(edit('কলাম B ইনসার্ট করো')[1][2],'2')
 assert.equal(b.data[1][1],'2')
 assert.throws(()=>edit('Insert column 2'))
 assert.throws(()=>edit('Set A2:A5 to =BAD()'))
 assert.throws(()=>edit('Copy A2:B3 to BH2'))
 assert.throws(()=>edit('Copy A2:A100000 to B2'))
 paneReady=true
 const target={values:[['']],formulas:[['']],load(){},insert(d){this.direction=d}}
 const source={values:[['=BAD()']],formulas:[['=BAD()']],load(){}}
 const tab={id:1,name:'Sales',load(){},getRange:a=>a==='A2'?source:target}
 globalThis.Excel={run:async fn=>fn({sync:async()=>{},workbook:{worksheets:{getActiveWorksheet:()=>tab}}})}
 const live=async cmd=>{const s='Active sheet: '+cmd;await rangeCommand(s,rangeOrder(s))}
 globalThis.confirm=()=>false;await live('Insert row 3');assert(!target.direction)
 globalThis.confirm=()=>true;await live('Insert row 3');assert.equal(target.direction,'Down')
 await live('Insert column B');assert.equal(target.direction,'Right')
 await live('Copy A2 to D2');assert.equal(target.values[0][0],"'=BAD()")
 target.formulas=[['=SUM(A1:A5)']];target.values=[[3]]
 await live('Set B2:B2 to 5');assert.equal(target.values[0][0],3)
})()
`,harness)
console.log('Bilingual range edits, overlap, insert, cancel, formula and size guards passed')
const deviceContext=vm.createContext({
 assert,document:{querySelector:()=>true},location:{protocol:'https:',hostname:'example.vercel.app',pathname:'/'},
 navigator:{onLine:true},window:{addEventListener(){}},queueMicrotask,TextDecoder,structuredClone,Response,
 fetch:async(url,opts)=>{
 assert.equal(url,'https://openrouter.ai/api/v1/chat/completions')
 assert.equal(opts.headers.Authorization,'Bearer session-test')
 assert.equal(opts.credentials,'omit')
 assert.equal(JSON.parse(opts.body).model,'openrouter/free')
 assert(!opts.body.includes('session-test'))
 return Response.json({choices:[{message:{content:'reply'},finish_reason:'stop'}]})
 }
})
for(const n of ['engine','memory','assistant'])vm.runInContext(js(n),deviceContext)
await vm.runInContext(String.raw`
(async()=>{
 assert.equal(spokenRequest('Please set cell C two to five.'),'Set C2 to 5')
 assert.equal(spokenRequest('সেল B দুই এ ২৫ বসাও।'),'Set B2 to 25')
 assert.equal(spokenRequest('Copy A two through B five to D two.'),'Copy A2:B5 to D2')
 assert.equal(spokenRequest('Please explain this amount.'),'Please explain this amount.')
 const reply=await cloudCall({provider:'freeRouter',token:'session-test',model:'anything',messages:[]})
 assert.equal(reply.text,'reply')
 let stored
 deviceDB={transaction(){
 const tx={abort(){tx.onabort()},objectStore:()=>({get(){
 const req={result:stored}
 queueMicrotask(()=>{req.onsuccess();if(!deviceConflict)tx.oncomplete()})
 return req
 },put(record){stored=record}})}
 return tx
 }}
 await deviceTransaction()
 await deviceTransaction('first draft')
 assert.equal(deviceRecord,'first draft')
 deviceRecord=null;await deviceTransaction()
 assert.equal(deviceRecord,'first draft')
 stored={rev:stored.rev+1,body:'another tab'}
 await assert.rejects(deviceTransaction('stale draft'))
 assert.equal(stored.body,'another tab')
 assert(deviceConflict)
})()
`,deviceContext)
console.log('Device reload, concurrent edit protection, spoken instructions, free-only request checks passed')

await vm.runInContext(`(async()=>{
 const original=state
 assert.equal(stillSafeToSwitch(),false)
 chat().text='';remember=true
 chat().pending=null
 chatSources.delete(chat())
 const cfg=accountConfig()
 assert.equal(cfg.google,'')
 assert(!signInOptions().includes('Continue with Google'))
 assert.throws(()=>useProfile('ms','','test@example.org'))
 assert.equal(state,original)
 msClient={acquireTokenSilent:async()=>({account:{homeAccountId:'mock-account',username:'test@example.org'}})}
 await signInProfile('profileMS',true)
 assert.equal(key,'sheetDesk3.verified.ms.mock-account')
 assert.equal(signedProfile.provider,'ms')
 assert.notEqual(state,original)
 assert.equal(book(),undefined)
})()`,harness)
console.log('Mock silent Microsoft profile, guest isolation and unavailable-provider checks passed')
