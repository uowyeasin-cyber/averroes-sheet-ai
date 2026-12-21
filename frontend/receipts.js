function receiptRead(text,score,file){
 const f=photoFields(text),raw=digits(text).replace(/^\s*[A-Z]{2}\s+[\d.]+\s*%\s*tax\s+/gim,'Tax '),flags=[]
 const amount=(name,label)=>{
 const rows=raw.split(/\r?\n/).map(x=>x.trim()).filter(x=>new RegExp('^(?:'+label+')(?:\\s|:|=|\\$|$)','i').test(x))
 if(!rows.length)return null
 if(rows.length>1){flags.push('Check multiple '+name+' lines');return NaN}
 const m=rows[0].match(/(?:^|[\s:=])[-+]?\s*(?:USD\s*)?\$?\s*([\d,]+(?:\.\d{1,2})?)\s*$/i)
 if(!m||!Number.isFinite(cents(m[1]))){flags.push('Check '+name);return NaN}
 return cents(m[1])
 }
 const sub=amount('subtotal','sub\\s*total|উপমোট'),tax=amount('tax','(?:sales )?tax|vat|কর')
 const tip=amount('tip','tip|gratuity'),discount=amount('discount','discount|coupon'),fee=amount('fee','service charge|delivery fee|service fee')
 if(/\b(?:refund|void|return receipt)\b/i.test(text))flags.push('Check refund or void before recording an expense')
 if(/\b(?:0?[1-9]|1[0-2])[-/](?:0?[1-9]|1[0-2])[-/](?:\d{4}|\d{2})\b/.test(raw))flags.push('Verify US date (MM/DD)')
 const kind=/invoice|চালান/i.test(text)?'Invoice':f.total||/receipt|subtotal|রসিদ|রিসিট/i.test(text)?'Receipt':/message|online|typing|yesterday|[0-9]:[0-9]{2} (am|pm)/i.test(text)?'Possible conversation':'Text or screenshot'
 if(badRead(text,score))flags.push('Check scan')
 if(f.company&&!text.toLowerCase().includes(f.company.toLowerCase()))flags.push('Verify merchant name')
 if(!f.company)flags.push('Check company')
 if(/\btax\b/i.test(raw)&&tax===null)flags.push('Check tax breakdown')
 if(!f.date)flags.push('Missing or ambiguous date')
 if(!f.total)flags.push('Check total')
 if(f.foreign)flags.push('Non-USD currency')
 const expected=sub+tax+tip+fee-discount
 if(f.total&&sub!==null&&Number.isFinite(expected)&&expected!==cents(f.total))flags.push('Total differs from subtotal, tax, fees, tips and discounts')
 if(sub!==null&&Number.isSafeInteger(expected)&&expected>0&&(!f.total||expected!==cents(f.total))&&!/refund|void|return receipt|balance forward|shipping|surcharge/i.test(text)&&!f.foreign){
 flags.push('Check original · calculated from visible charges $'+(expected/100).toFixed(2)+' · not confirmed')
 }
 return {...f,file,text,kind,flags}
}
function receiptIssues(items){
 const keys=items.map(x=>JSON.stringify([x.company.trim().toLowerCase(),x.date,cents(x.total)]))
 return items.map((x,i)=>[...x.flags,...(x.total&&keys.indexOf(keys[i])!==i?['Possible duplicate']:[])])
}
function receiptSheet(items){
 const issues=receiptIssues(items)
 return check({name:'Receipt expenses',data:[['Date','Company','Expenses','Currency','Receipt','Review'],...items.map((x,i)=>[x.date,x.company,x.total,'USD',x.file,issues[i].join(' · ')||'Reviewed'])]})
}
async function scanGroup(files){
 if(!files.length||files.length>20||files.some(f=>!photoFile(f)||f.size>12000000)||files.reduce((n,f)=>n+f.size,0)>60000000)return info('Select 1–20 images, up to 12 MB each and 60 MB total.')
 const group={files,items:[],auto:true},items=group.items
 for(const f of files){
 await scanPhoto(f,group)
 const s=scanSession
 if(!s||s.queue!==group||!$('modal').open)return
 items.push(receiptRead(s.text,s.score,f.name))
 discardScan()
 }
 reviewGroup(items,files)
}
function reviewGroup(items,files){
 const urls=files.map(f=>URL.createObjectURL(f))
 dialog('Review '+items.length+' photos','<div class="receipts"><small>Check each total against the original. USD only · US dates (MM/DD/YYYY). Uncheck unrelated photos.</small><div id="groupList"></div><p id="sumGroup"></p><button class="dark" id="groupMake">Preview Excel + audit</button><button id="groupAsk">Ask about selected text</button><small id="groupError" role="alert"></small></div>')
 $('modal').addEventListener('close',()=>urls.forEach(u=>URL.revokeObjectURL(u)),{once:true})
 const selected=()=>items.filter((x,i)=>$('include'+i).checked)
 const refresh=()=>{
 const list=selected(),issues=receiptIssues(list)
 let sum=0,invalid=0
 items.forEach((x,i)=>{
 const k=list.indexOf(x)
 $('flag'+i).textContent=k<0?'Excluded':issues[k].join(' · ')||'Check against original'
 if(k<0)return
 if(!x.total||!Number.isFinite(cents(x.total))||x.foreign||!x.date||!x.company.trim())invalid++
 else sum+=cents(x.total)
 })
 $('sumGroup').textContent=list.length+' selected · '+(invalid?invalid+' need corrections':'USD '+(sum/100).toFixed(2))
 $('groupMake').disabled=!!invalid||!list.length
 $('groupAsk').disabled=!list.length
 }
 items.forEach((x,i)=>{
 const el=document.createElement('section')
 el.innerHTML='<label><input type="checkbox" id="include'+i+'" checked> '+(i+1)+' · '+esc(x.kind)+' · '+esc(x.file)+'</label><div class="receiptFields"><input aria-label="Company" placeholder="Company"><input aria-label="Date" type="date"><input aria-label="Total USD" placeholder="USD" inputmode="decimal"></div><small id="flag'+i+'"></small><details><summary>Original &amp; recognized text</summary><img alt="Source photo" loading="lazy"><textarea rows="7" aria-label="Recognized text"></textarea></details>'
 $('groupList').append(el);el.querySelector('img').src=urls[i]
 const ta=el.querySelector('textarea');ta.value=x.text;ta.oninput=()=>{
 Object.assign(x,receiptRead(ta.value,0,x.file))
 el.querySelectorAll('.receiptFields input').forEach((field,j)=>field.value=x[['company','date','total'][j]])
 refresh()
 }
 el.querySelectorAll('.receiptFields input').forEach((field,j)=>{
 const name=['company','date','total'][j]
 field.value=x[name]
 field.oninput=()=>{x[name]=field.value.trim();refresh()}
 })
 $('include'+i).onchange=refresh
 })
 refresh()
 $('groupAsk').onclick=()=>{
 try{const list=selected();const old=chatSources.get(chat());attachSource(list.length+' photos',list.map(x=>x.text+'\nReviewed fields: '+JSON.stringify([x.date,x.company,x.total])).join('\n\n'));if(!old||old.receipts)chatSources.get(chat()).receipts=[...(old?.receipts||[]),...list];closeDlg()}catch(e){$('groupError').textContent=e.message}
 }
 $('groupMake').onclick=()=>{
 const list=selected()
 if(receiptIssues(list).some(a=>a.length)&&!confirm('Some photos have warnings. Have you verified all dates, amounts and possible duplicates?'))return
 separatePreview(receiptSheet(list),'Reviewed '+list.length+' receipts')
 }
}
function receiptCommand(s){
 const src=chatSources.get(chat()),items=src?.receipts
 if(!items)return false
 if(/^(?:rewrite|rewrite this|রিরাইট করো|গুছিয়ে দাও|গুছিয়ে দাও)$/i.test(s)&&!aiMode()){
 answerChat(s,items.map(x=>x.text.split('\n').map(l=>l.trim().replace(/[ \t]+/g,' ')).filter(Boolean).join('\n')).join('\n\n'));return true
 }
 if(/^(?:check|check errors|check for mistakes|ভুল ধরো|ভুল আছে কি)[?।]?$/i.test(s)){
 answerChat(s,receiptIssues(items).map((a,i)=>items[i].file+' · '+(a.join(' · ')||'No basic receipt warnings. Verify original.')).join('\n'));return true
 }
 if(/^(?:what is this|what are these|এটা কি|এটা কী|এগুলো কী)[?।]?$/i.test(s)){
 answerChat(s,items.map(x=>[x.kind,x.company,x.date,x.total,...x.flags].filter(Boolean).join(' · ')).join('\n'));return true
 }
 if(!/excel|spreadsheet|এক্সেল|টেবিল|শিট|যোগ|বিয়োগ|বিয়োগ|sum|total|subtract|মোট/i.test(s))return false
 const make=tableRequest(s)||/(?:convert|turn).*(?:excel|spreadsheet)|(?:এক্সেল|শিট).*(?:বানিয়ে|বানিয়ে|কনভার্ট)/i.test(s)||/^(?:excel|এক্সেল|spreadsheet)$/i.test(s)
 const diff=/^(?:subtract|বিয়োগ|বিয়োগ|বিয়োগ করো|বিয়োগ করো|first minus second)[?।]?$/i.test(s)
 if(!make&&!diff&&!/^(?:(?:add|sum|total)(?: up)?(?: all)?(?: the)?(?: receipts?| amounts?| totals?)?|যোগ(?: করে দাও| করো)?|মোট(?: কত| টাকা কত)?|সবগুলো যোগ করে দাও)[?।]?$/i.test(s))return false
 if(make&&src.items?.length===items.length&&src.items.every(x=>x.original)&&items.some(x=>!x.total||!Number.isFinite(cents(x.total))||x.foreign||!x.date||!x.company)){
 reviewGroup(items.map(x=>({...x})),src.items.map(x=>x.original));return true
 }
 if(items.some(x=>!x.total||!Number.isFinite(cents(x.total))||x.foreign||make&&(!x.date||!x.company))||diff&&items.length!==2){if(src.items)fileSuggestions(src);info('Check totals, dates and currency. Subtraction needs exactly two totals.');return true}
 if(receiptIssues(items).some(a=>a.length)&&!confirm('Check these warnings before continuing.\n'+receiptIssues(items).flat().join(' · ')+'\nInclude all selected receipts?'))return true
 if(make)(book()?separatePreview:stage)(receiptSheet(items),s)
 else answerChat(s,items.map(x=>x.total).join(diff?' − ':' + ')+' = USD '+(items.reduce((n,x,i)=>n+(diff&&i?-1:1)*cents(x.total),0)/100).toFixed(2))
 return true
}
function addReceiptAudit(wb,b){
 const [h,...rows]=b.data
 if(h.join('|')!=='Date|Company|Expenses|Currency|Receipt|Review')return
 const sh=wb.addWorksheet('Receipt audit',{views:[{state:'frozen',ySplit:1}]})
 sh.columns=[{width:30},{width:24},{width:60}]
 const title=sh.addRow(['Expense reconciliation','USD','Review notes'])
 title.font={bold:true,color:{argb:'FFFFFFFF'}};title.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF126452'}}
 let sum=0,bad=0
 const seen=new Set(),by=new Map()
 rows.forEach(([date,co,amount,currency,file,note],i)=>{
 const value=cents(amount),key=JSON.stringify([date,co?.trim().toLowerCase(),value])
 if(!asDate(date)||!co?.trim()||!String(amount??'').trim()||!Number.isFinite(value)||currency!=='USD'){bad++;sh.addRow(['Data row '+(i+2),null,'Excluded · check date, company, amount or currency']);return}
 if(seen.has(key)||note!=='Reviewed')sh.addRow(['Data row '+(i+2),value/100,seen.has(key)?'Possible duplicate · included':note])
 seen.add(key);sum+=value;by.set(co,(by.get(co)||0)+value)
 })
 sh.addRow(['Total included',sum/100,bad+' excluded · snapshot at export']).font={bold:true}
 sh.addRow(['By company'])
 for(const [co,n] of by)sh.addRow([co,n/100])
 sh.getColumn(2).numFmt='"$"#,##0.00'
 sh.getColumn(3).alignment={wrapText:true}
 sh.getRow(1).height=26
}
