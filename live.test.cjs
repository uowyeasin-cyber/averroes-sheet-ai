const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const ctx=vm.createContext({assert,console,window:{addEventListener(){}}})
for(const f of ['engine','connect','conversation','intake'])vm.runInContext(fs.readFileSync('frontend/'+f+'.js','utf8'),ctx)
async function test(){
paneReady=true
const c={},log=[],grid=[['Name','Amount'],['Tea',5],['Milk',10]]
let result
Object.assign(globalThis,{chat:()=>c,book:()=>null,info:t=>result=t,answerChat:(s,t)=>result=t,confirm:()=>true})
const tab={load(){},id:1,name:'Data',getUsedRange:()=>({load(){},columnCount:2,rowCount:grid.length,rowIndex:0,columnIndex:0}),
 getRange:a=>({load(){},formulas:[['Name']],delete:d=>log.push([a,d]),insert:d=>log.push([a,d])}),
 getRangeByIndexes:(y,x,h,w)=>({load(){},address:'Data',get values(){return Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>grid[y+i]?.[x+j]??''))},get text(){return this.values},get formulas(){return this.values},set values(data){log.push([y,x,data])}})}
globalThis.Excel={run:fn=>fn({sync:async()=>{},workbook:{getSelectedRange:()=>({rowIndex:1,rowCount:1,load(){}}),worksheets:{load(){},items:[tab],getActiveWorksheet:()=>tab,add(name){log.push(name);return {...tab,activate(){}}}}}})}
for(const cmd of ['delete row 2','২ নম্বর রো ডিলিট করে দাও','রো ২ মুছে দাও','row 2 delete koro','delete row two','delete selected row']){
 await executeRows(cmd,rowRequest(cmd))
 assert.deepEqual(log.pop(),['2:2','Up'],cmd+' '+result)
}
assert(!rowRequest('do not delete row 3'))
assert(!rowRequest('delete row 2?'))
await executeRows('insert',rowRequest('insert rows 2:4'));assert.deepEqual(log.pop(),['2:4','Down'])
confirm=()=>false;await executeRows('delete',rowRequest('delete row 2'));assert.equal(log.length,0)
confirm=()=>{grid[1][0]='Changed';return true}
await executeRows('delete',rowRequest('delete row 2'));assert.equal(log.length,0);assert.match(result,/changed/)
confirm=()=>true
await executeRows('append',rowRequest('add row: Fruit | 10'));assert.deepEqual(log.pop(),[3,0,[['Fruit',10]]])
await writeLive('edit',excelDestination('edit row 2: Apple | 15'));assert.deepEqual(log.pop(),[1,0,[['Apple',15]]])
await writeLive('new',excelDestination('Create sheet Sales with columns Name, Amount'));assert.deepEqual(log,['Sales',[0,0,[['Name','Amount']]]]);log.length=0
chatSources.set(c,{items:[{table:[['Amount','Name'],['16','Mango']]}]})
await writeLive('append',excelDestination('append after row 3'));assert.deepEqual(log.pop(),[3,0,[['Mango',16]]])
await writeLive('insert',excelDestination('B5 থেকে বসাও'));assert.deepEqual(log.pop(),[4,1,[['Amount','Name'],[16,'Mango']]])
assert(excelDestination('একটা এক্সেল শিট তৈরি করে দাও').newTab)
assert(!excelDestination('how do I add a sheet?'))
assert.equal(pdfLines([{str:'Item',transform:[1,0,0,1,0,100],width:30},{str:'Price',transform:[1,0,0,1,90,100],width:30},{str:'Orange',transform:[1,0,0,1,0,80]}]),'Item\tPrice\nOrange')
const samples=Array.from({length:12},(_,i)=>({file:i+'.png',kind:'Receipt',text:'Vendor: City Store\nReceipt # '+(500+i)+'\nTax $1.20\nThank you for shopping!',date:'2026-12-18',total:String(i+20)}))
const receiptRows=entryRows(samples)
const dest={id:'test',x:0,y:0,data:[['Vendor','Amount'],['West','15']]}
const preview=entryPreview(dest,receiptRows)
assert.equal(preview.rows.filter(x=>x.selected).length,12)
assert.deepEqual(preview.rows[11].values,['City Store','31'])
assert(!importable({text:'... -- ~~'}))
const range={load(){},rowIndex:1,columnIndex:0,rowCount:1,columnCount:2,values:[['West',15]],formulas:[['West',15]],address:'Sheet1!A2:B2'}
const sh={load(){},id:'test',getRangeByIndexes:()=>({load(){},text:[dest.data[0]]})}
Excel.run=async fn=>fn({sync:async()=>{},workbook:{worksheets:{getActiveWorksheet:()=>sh},getSelectedRange:()=>range}})
await assert.rejects(replaceSelection(dest,[['Test','25'],['Test','30']],c),/Select/)
range.formulas[0][1]='=15'
await assert.rejects(replaceSelection(dest,[['Test','25']],c),/formulas/)
range.formulas[0][1]=15
assert.equal(await replaceSelection(dest,[['Test','25']],c),range.address)
assert.deepEqual(range.values,[['Test',25]])
console.log('12 receipt rows, selection guards, replacement and live adapter checks passed')
}
vm.runInContext('('+test.toString()+')()',ctx).catch(e=>{console.error(e);process.exitCode=1})
vm.runInContext('('+function(){
 assert.equal(normalizeVoiceOrder('তিন নম্বর রো ডিলিট করে দাও'),'delete row 3')
 assert.equal(normalizeVoiceOrder('Put 120 into cell B 4'),'Set B4 to 120')
 assert.equal(normalizeVoiceOrder('বি দুই সেলে ৩০ বসাও'),'Set B2 to 30')
 assert.equal(sheetOutput('share sheet as PDF').kind,'pdf')
 assert(sheetOutput('save selection as PNG').selection)
 assert(!sheetOutput('Create Excel sheet'))
 assert.equal(formatRequest('Format C2:C7 USD').style,'usd')
 assert(!approvedRoute('execute arbitrary code'))
 assert(!approvedRoute('delete row 3\nset B1 to 30'))
 assert.equal(visualResult(JSON.stringify({text:'Total $50',purpose:'Payment due'})).text,'Total $50')
 assert.throws(()=>visualResult('{}'))
 console.log('Voice normalization, exports, formatting and vision validation passed')
}.toString()+')()',ctx)
vm.runInContext('('+function(){
 assert.equal(fieldOrder('Please chnage Amuont in rwo 7 to 50').key,'Amuont')
 assert.equal(resolveField(['Vendor','Amount'],'Amuont',0),1)
 assert.throws(()=>resolveField(['Cost','Cast'],'Cest',0))
 const q=fieldOrder('৫ নম্বর রোতে Amount ২৫০ করো')
 assert.deepEqual(q,{row:5,key:'Amount',value:'250'})
 assert.deepEqual(fieldOrder('Change Amount in row 7 to 199.99'),{row:7,key:'Amount',value:'199.99'})
 assert.equal(resolveField(['Vendor','Expenses'],'Amount',3),4)
 assert.throws(()=>resolveField(['Amount','Amount'],'Amount',0))
 assert.equal(fieldOrder('Set B5 to 12'),undefined)
 assert(batchOrder('সব ফাইলের তথ্য এই শিটের শেষে যোগ করো'))
 assert(!batchOrder('do not add to this sheet'))
 const records=entryRows([{text:'Supplier: West\nInvoice # 555\nSales Tax $2.50\nTotal $30.50',total:'30.50',file:'one.pdf',kind:'Invoice'},{text:'Task: Repair\nVendor: East',file:'two.png'}])
 assert(pdfToSheet('convert this PDF to Excel'))
 assert(pdfToSheet('পিডিএফ থেকে এক্সেল বানাও'))
 assert(!pdfToSheet('Excel to PDF'))
 const invoice={file:'bill.pdf',kind:'Invoice',company:'West',total:'22.00',text:'West\nInvoice # ABC\nSubtotal $20.00\nTax $2.00\nTotal $22.00\nTerms: Pay now\nContact: private'}
 const bill=sourceRows({items:[invoice]},'Excel only vendor, tax and total')
 assert.deepEqual(bill.data,[['Company','Tax','Amount'],['West','2.00','22.00']])
 assert(!JSON.stringify(documentRegister([invoice])).includes('private'))
 assert.deepEqual(requestedFields('শুধু তারিখ, দোকান ও মোট টাকা দিয়ে শিট বানাও'),['Date','Company','Amount'])
 assert.throws(()=>documentRegister([invoice],'only date'))
 assert.equal(entryPreview({data:[['Vendor','Amount']]},entryRows([{...invoice,weak:true}])).rows[0].selected,false)
 const p=entryPreview({data:[['Vendor','Reference','Tax','Amount','Task','Source']]},records)
 assert.deepEqual(p.rows.map(r=>r.values),[['West','555','2.50','30.50','','one.pdf'],['East','','','','Repair','two.png']])
 console.log('Mixed document mapping and named column commands passed')
}.toString()+')()',ctx)
