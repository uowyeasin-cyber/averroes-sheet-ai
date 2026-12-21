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
console.log('Live Excel adapter checks passed')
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
