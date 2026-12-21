const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs')
let ctx=vm.createContext({assert,structuredClone,window:{}})
for(let n of ['engine','dashboard','review'])vm.runInContext(fs.readFileSync('frontend/'+n+'.js','utf8'),ctx)
vm.runInContext(String.raw`
assert(voiceNoise('-e-ra-----e--e--eeeeeeee-----al-al-a'))
assert(!voiceNoise('Set C2 to 25'))
assert(!voiceNoise('লেনদেন তৈরি করো'))
assert(looksLikeRequest('yeah hello create exception for me excel sheet'))
assert(badRead('ABC',35))
assert(badRead('----e----',99))
const text='West Market\nDate 12/13/2026\nSubtotal $25.00\nTax $1.25\nTOTAL $26.25'
assert(!badRead(text,92))
let f=photoFields(text)
assert.equal(f.company,'West Market')
assert.equal(f.date,'2026-12-13')
assert.equal(f.total,'26.25')
assert.equal(photoFields('মোট টাকা ১২.৫০').total,'12.50')
assert(photoFields('Total ৳ ২৫').foreign)
assert.equal(photoFields('Total 30\nTotal 40').total,'')
assert.equal(photoFields('Subtotal 30').total,'')
assert.equal(photoFields('Date 01/02/2026').date,'2026-01-02')
f.type=4
let b=ledgerEntry(null,f)
assert.equal(b.data[1].join(','),'2026-12-13,West Market,Expense,26.25')
assert.throws(()=>ledgerEntry(b,f),/duplicate/)
assert.throws(()=>ledgerEntry(null,{...f,date:'2026-02-31'}))
assert.throws(()=>verifiedTable('foo\nbar'))
assert.throws(()=>verifiedTable('A,B\n1,2,3'))
assert.equal(verifiedTable('A,B\n1,2').length,2)
`,ctx)
console.log('Review checks passed')
vm.runInContext('window.addEventListener=()=>{}',ctx)
for(let n of ['batch','connect'])vm.runInContext(fs.readFileSync('frontend/'+n+'.js','utf8'),ctx)
vm.runInContext([
"assert.equal(excelIntent('এক্সেল ফাইল খোলো'),'local')",
"assert.equal(excelIntent('Open Excel online'),'online')",
"assert.equal(outputValues([['=23']])[0][0],\"'=23\")",
"let p=sheetPlan('Create 5 columns and 10 rows from receipts, company West Market, category Supplies, location Boston')",
"assert.equal(p.location,'Boston');assert.equal(p.company,'West Market');assert.equal(p.rows,10);assert.equal(p.columns.length,5)",
"let bp=sheetPlan('পাঁচটা কলাম দশটা রো কোম্পানি ঢাকা, খরচের ধরন পরিবহন, লোকেশন সিলেট')",
"assert.equal(bp.rows,10);assert.equal(bp.columns.length,5);assert.equal(bp.category,'পরিবহন')",
"let result=batchBook(bp,[{...bp,total:'45',file:'abc.jpg'}]);assert.equal(result.data.length,11);assert(result.data[1].includes('45'));assert(result.data[1].includes('সিলেট'))"
].join(';\n'),ctx)
console.log('Workbook command checks passed')
global.ExcelJS=require('./frontend/exceljs.min.js')
const {writeBook,readBook}=require('./frontend/engine')
const b=vm.runInContext('result',ctx)
writeBook(structuredClone(b)).then(readBook).then(data=>{
 assert.equal(data[0].length,5)
 assert(data[1].includes('সিলেট'))
 assert(data[1].includes('45'))
 console.log('XLSX round-trip passed')
})
