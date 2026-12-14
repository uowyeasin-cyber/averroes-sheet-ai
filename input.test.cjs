const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
let draft={value:'draft',focus(){},dispatchEvent(){},setRangeText(t,n){this.value=this.value.slice(0,n)+t}}
let c={},photos,called,preview,write,info
const ctx=vm.createContext({window:{addEventListener(){}},console,setTimeout,clearTimeout,Event,TextDecoder,TextEncoder,Blob,$:id=>id==='msg'?draft:{},chat:()=>c,document:{},rec:null,busy:false,aiBusy:null,info:x=>info=x,esc:String,button:()=>'',isBn:()=>false,cancelVoice(){},scanGroup:f=>photos=f,importFile:f=>called=f,book:()=>preview,separatePreview:b=>preview=b,confirm:()=>true})
for(let name of ['engine','conversation','intake','connect','dashboard','review','receipts'])vm.runInContext(fs.readFileSync('frontend/'+name+'.js','utf8'),ctx)
async function test(){
 ctx.separatePreview=b=>preview=b
 const event=(files,text='')=>({preventDefault(){},clipboardData:{files,getData:()=>text,types:['text/html']}})
 const photo={name:'photo',type:'image/png',size:150}
 ctx.handlePaste(event([photo,photo]));assert.equal(vm.runInContext('queuedFiles.get(chat()).length',ctx),2);assert.equal(photos,undefined);vm.runInContext('queuedFiles.delete(chat())',ctx)
 ctx.handlePaste(event([photo],'A\tB\n1\t2'));assert.equal(draft.value,'draft\nA\tB\n1\t2')
 const files=['one','two'].map(t=>Object.assign(new Blob([t]),{name:t+'.txt'}))
 ctx.answerChat=()=>{};await ctx.intake(files);await ctx.submitFiles('');const src=vm.runInContext('chatSources.get(chat()).text',ctx)
 assert(src.includes('one')&&src.includes('two'))
 await ctx.intake([{size:13000000}]);assert.match(info,/12 MB/)
 const range={load(){},rowCount:2,columnCount:2,text:[['Name','Amount'],['Tea','12.50']]}
 ctx.Excel={run:async cb=>cb({sync:async()=>{},workbook:{getSelectedRange:()=>range,worksheets:{add:()=>({activate(){},getRange:key=>({set values(v){write=[key,v]}})})}}})}
 vm.runInContext('paneReady=true',ctx)
 await ctx.excelAction('read');assert.equal(preview.data,range.text)
 await ctx.excelAction('write');assert.equal(write[0],'A1:B2');assert.equal(write[1][1][1],12.5)
 assert.equal(ctx.outputValues([['=123']])[0][0],"'=123")
 console.log('Multi-file intake, pasted tables, selection and simulated Office write passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
