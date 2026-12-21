const col=i=>i<26?String.fromCharCode(65+i):col(Math.floor(i/26)-1)+col(i%26)
const num=s=>s.toUpperCase().split('').reduce((v,x)=>26*v+x.charCodeAt(0)-64,0)-1
const digits=s=>s.replace(/[০-৯]/g,x=>String(x.charCodeAt(0)-2534))
function parse(s){
 const sep=s.includes('\t')?'\t':s.includes('|')?'|':s.includes(',')?',':';'
 let a=[],r=[],v='',q=false
 s=s.trim().replace(/^\ufeff/,'').replace(/\r\n?/g,'\n')
 for(let i=0;i<=s.length;i++){
 let ch=s[i]??'\n'
 if(ch==='"'&&(q||!v)){if(q&&s[i+1]==='"'){v+='"';i++}else q=!q}
 else if(!q&&(ch===sep||ch==='\n')){r.push(v.trim());v='';if(ch==='\n'){if(r.some(Boolean))a.push(r);r=[]}}
 else v+=ch
 }
 if(q)throw Error('Close the quotation mark in the pasted data.')
 return a
}
const check=b=>{
 if(!b.data.length||!b.data[0].some(Boolean))throw Error('Add a column heading first.')
 if(b.data.length>2001||b.data.some(r=>r.length>60||r.some(v=>String(v).length>5000))||JSON.stringify(b).length>500000)throw Error('Use up to 2,000 rows, 60 columns and 500 KB of cell data.')
 return b
}
function setcell(b,x,y,v){
 if(!b||x<0||x>=60||y<0||y>2000)throw Error('Choose a cell between A1 and BH2001.')
 let data=structuredClone(b.data)
 while(data.length<=y)data.push([])
 while(data[y].length<=x)data[y].push('')
 data[y][x]=v
 return check({...b,data})
}
function run(s,b,defaultName='Workbook'){
 s=s.trim();let text=digits(s),m
 if((m=text.match(/^(?:set |change |edit |update |সেল |পরিবর্তন )?(?:cell )?([a-z]{1,2})\s*(\d+)\s*(?:=|to |as |এ |তে |হবে |এর মান )(.+)$/i)))return setcell(b,num(m[1]),+m[2]-1,m[3].trim().replace(/\s+(করো|করে দাও|বসাও|দাও)$/,''))
 if((m=text.match(/^(?:set |change |update )?(?:row|রো)\s*(\d+)[, ]+\s*(?:column|কলাম)?\s*(.+?)\s*(?:=| to | হবে | এ )\s*(.+)$/i))){
 let x=b?.data[0].findIndex(v=>String(v).toLowerCase()===m[2].toLowerCase())??-1
 if(x<0&&/^[a-z]{1,2}$/i.test(m[2]))x=num(m[2])
 return setcell(b,x,+m[1]-1,m[3])
 }
 if((m=s.match(/^(?:add column|নতুন কলাম)\s+(.+)$/i))&&b)return setcell(b,Math.max(...b.data.map(r=>r.length)),0,m[1])
 if((m=s.match(/^(?:rename file|rename workbook|ফাইলের নাম)\s+(.+)$/i))&&b)return {...b,name:m[1]}
 let explicit=s.match(/^(?:create|make|new)\s+(?:an?\s+)?(?:excel\s+)?(?:(?:workbook|file|sheet)\s+)?(?:called |named )?([^\n:]+?)(?:\s+with)?(?:\s+columns?\s*:?\s*|:\s*|\n)([\s\S]+)$/i)||s.match(/^(.+?)\s+নামে[^\n]*?কলাম\s*[:：]?\s*([\s\S]+)$/)
 let name=explicit?explicit[1].trim().replace(/^["']|["']$/g,''):b?.name||defaultName
 let content=(explicit?explicit[2]:s).replace(/^(?:append|add row|add rows|কলাম|columns?)\s*:?\s*/i,'').replace(/\n(?:rows?|ডেটা)\s*:\s*/i,'\n')
 if(!explicit&&!/[\t,|;\n]/.test(content)&&!/^add row /i.test(s))throw Object.assign(Error('Which spreadsheet action should I take?'),{code:'NEED_ACTION'})
 let data=parse(content)
 if(b&&!explicit){
 let headers=b.data[0].map(x=>String(x).toLowerCase()),first=data[0]?.map(x=>String(x).toLowerCase())||[]
 if(first.length===headers.length&&headers.every(h=>first.includes(h))&&new Set(first).size===first.length)data=data.slice(1).map(r=>headers.map(h=>r[first.indexOf(h)]??''))
 const width=Math.max(...b.data.map(r=>r.length))
 if(data.some(r=>r.length>width))throw Error('Extra columns detected. Start a new chat or add a column first.')
 data=b.data.concat(data)
 }
 return check({name,data})
}
async function readBook(buf){
 let wb=new ExcelJS.Workbook();await wb.xlsx.load(buf)
 let sh=wb.worksheets[0]
 if(!sh||sh.rowCount>2001||sh.columnCount>60)throw Error('Choose a smaller workbook.')
 let data=[]
 for(let i=1;i<=sh.rowCount;i++){
 let a=[]
 for(let j=1;j<=sh.columnCount;j++){
 let cell=sh.getCell(i,j),v=cell.value
 if(cell.formula&&cell.result===undefined)throw Error('A formula has no cached value. Export as CSV first.')
 a.push(v instanceof Date?v.toISOString().slice(0,10)==="1899-12-30"?v.toISOString().slice(11,16):v.toISOString().slice(0,19).replace("T00:00:00",""):cell.text)
 }data.push(a)
 }
 return data
}
async function writeBook(b){
 let wb=new ExcelJS.Workbook(),sh=wb.addWorksheet('Data',{views:[{state:'frozen',ySplit:1}]})
 let n=Math.max(...b.data.map(r=>r.length))
 sh.columns=Array.from({length:n},(_,i)=>({width:Math.min(48,Math.max(14,...b.data.map(r=>String(r[i]??'').length+5)))}))
 const currencyIndex=b.data[0].findIndex(h=>/^currency$/i.test(String(h).trim()))
 b.data.forEach((r,y)=>{
 let row=sh.addRow(r.map(v=>y&&/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v)&&v.length<15?Number(v):String(v)))
 row.height=y?21:27
 for(let x=1;x<=n;x++){let c=row.getCell(x);if(y&&(currencyIndex<0||/^USD$/i.test(r[currencyIndex]))&&typeof c.value==='number'&&/^(sales|amount|expenses?|cost|refunds?|tax|total|tip)$/i.test(b.data[0][x-1]))c.numFmt='"$"#,##0.00'
 c.font={name:'Calibri',size:11,bold:!y,color:{argb:y?'FF20342F':'FFFFFFFF'}};c.alignment={vertical:'middle',indent:1};c.fill={type:'pattern',pattern:'solid',fgColor:{argb:!y?'FF126452':y%2?'FFFFFFFF':'FFF1F7F5'}}}
 })
 sh.autoFilter='A1:'+col(n-1)+'1'
 if(typeof addReceiptAudit==="function")addReceiptAudit(wb,b)
 return wb.xlsx.writeBuffer()
}
if(typeof module!=='undefined')module.exports={run,parse,writeBook,readBook}
