const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const ctx=vm.createContext({window:{},console,assert,structuredClone,setTimeout,clearTimeout,TextEncoder,TextDecoder,Buffer,process})
vm.runInContext(fs.readFileSync('frontend/exceljs.min.js','utf8'),ctx);ctx.ExcelJS=ctx.window.ExcelJS
for(const n of ['engine','dashboard','review','receipts'])vm.runInContext(fs.readFileSync('frontend/'+n+'.js','utf8'),ctx)
vm.runInContext(String.raw`
(async()=>{
 const sample='Market No. 12\n12/19/26\nSubtotal $20.00\nDiscount -$2.00\nSales tax $1.50\nTip $3.50\nTotal $23.00'
 const item=receiptRead(sample,98,'photo')
 assert.equal(item.date,'2026-12-19')
 assert.equal(item.total,'23.00')
 assert.deepEqual(item.flags,[])
 assert(receiptRead(sample.replace('23.00','22.99'),92,'photo').flags.some(x=>x.includes('differs')))
 assert.equal(photoFields('01/02/2026\n01/02/2026').date,'2026-01-02')
 assert.equal(photoFields('01/02/2026\n01/03/2026').date,'')
 assert.equal(photoFields('12/04/3007 EXPIRES 02/22/18').date,'')
 assert.equal(photoFields('Total USD $1,240.99').total,'1240.99')
 assert(photoFields('Total RM20.00').foreign)
 assert.equal(receiptIssues([item,item])[1][0],'Possible duplicate')
 const items=Array.from({length:10},(_,i)=>({...item,date:'2026-12-'+(10+i)}))
 const b=receiptSheet(items)
 assert.equal(ledger(b).records.length,10)
 const workbook=new ExcelJS.Workbook()
 await workbook.xlsx.load(await writeBook(b))
 assert.equal(workbook.worksheets.length,2)
 assert.equal(workbook.worksheets[1].getCell('B2').value,230)
 b.data[2][3]='CAD'
 assert.equal(ledger(b).records.length,9)
 console.log('US dates, discounts, tips, taxes, duplicate checks, ten-row audit and currency isolation passed')
})()`,ctx).catch(e=>{console.error(e);process.exitCode=1})
