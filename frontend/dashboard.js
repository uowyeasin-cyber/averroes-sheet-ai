const aliases=[
 ['date','transaction date','তারিখ','day'],
 ['company','vendor','customer','client','supplier','business','merchant','কোম্পানি','প্রতিষ্ঠান','ক্রেতা','বিক্রেতা'],
 ['sales','revenue','income','sale','বিক্রি','বিক্রয়','আয়','আয়','বিক্রয়'],
 ['cost','cogs','cost of goods sold','purchase cost','ক্রয়মূল্য','ক্রয়মূল্য','ক্রয়','পণ্যের খরচ'],
 ['expenses','expense','operating expense','operating expenses','খরচ','ব্যয়','ব্যয়'],
 ['refund','refunds','returns','ফেরত'],
 ['amount','total','টাকা','পরিমাণ','মোট'],
 ['type','transaction type','ধরন','ধরণ'],['time','transaction time','hour','সময়','সময়']]
const headers=['Date','Company','Sales','Cost','Expenses','Refunds','Amount','Type','Time']
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
function asDate(v){
 let t=digits(String(v??'').trim()),m=t.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)||t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
 if(!m)return ''
 let [y,mo,d]=m[1].length===4?m.slice(1):[m[3],m[1],m[2]],dt=new Date(+y,+mo-1,+d)
 return dt.getFullYear()===+y&&dt.getMonth()===+mo-1&&dt.getDate()===+d?iso(dt):''
}
function asHour(v){
 let m=digits(String(v??'').trim()).match(/^(\d{1,2})(?::[0-5]\d(?::[0-5]\d)?)?\s*(am|pm)?$/i)
 if(!m||+m[1]>23||m[2]&&(+m[1]>12||+m[1]===0))return null
 return m[2]?+m[1]%12+(m[2].toLowerCase()==='pm'?12:0):+m[1]
}
function cents(v){
 let s=digits(String(v??'').trim()).replace(/^\$\s*/,'')
 if(!s)return 0
 if(!/^(?:\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(s))return NaN
 let n=Math.round(Number(s.replaceAll(',',''))*100)
 return n<=1e12?n:NaN
}
const mapping=b=>aliases.map(list=>b.data[0].findIndex(v=>list.includes(String(v).trim().toLowerCase().replaceAll('_',' ').replace(/\s*\(usd\)$/,''))))
function ledger(b,map=mapping(b)){
 let [di,ci,si,ki,ei,ri,ai,ti,hi]=map,typed=si<0&&ki<0&&ei<0&&ri<0&&ai>=0&&ti>=0
 if(di<0||(!typed&&[si,ki,ei,ri].every(i=>i<0)))return null
 const currency=b.data[0].findIndex(h=>/^(currency|মুদ্রা)$/i.test(String(h).trim()))
 let records=[],bad=[],missing=false
 for(let j=1;j<b.data.length;j++){
 let r=b.data[j],parts=String(r[di]||'').trim().split(/[T ]/),date=asDate(parts[0]),hour=asHour(r[hi]||parts[1]),company=String(r[ci]||'Unassigned').trim()||'Unassigned',values=[si,ki,ei,ri].map(i=>r[i]??'')
 if(!r.some(v=>String(v).trim()))continue
 if(currency>=0&&!/^(?:USD|US\$|\$)$/i.test(String(r[currency]??'').trim())){bad.push(j+1);continue}
 if(typed){
 let kind=String(r[ti]||'').toLowerCase().trim(),k=aliases.slice(2,6).findIndex(arr=>arr.includes(kind))
 if(k<0||!String(r[ai]??'').trim()){bad.push(j+1);continue}
 values=['0','0','0','0'];values[k]=r[ai]
 }
 let [sales,cost,expense,refund]=values.map(cents)
 if(!date||![sales,cost,expense,refund].every(Number.isFinite)||values.every(x=>!String(x).trim())){bad.push(j+1);continue}
 let incomplete=!typed&&[si,ki,ei].some(i=>i>=0&&!String(r[i]??'').trim())
 records.push({row:j+1,hour,date,company,sales,cost,expense,refund,incomplete,kind:typed?String(r[ti]).toLowerCase().trim():null})
 }
 return {records,bad,typed,hasSales:typed||si>=0,hasCost:typed||ki>=0||ei>=0,hasCompany:ci>=0}
}
function summary(records){
 let total={sales:0,cost:0,expense:0,refund:0,count:records.length}
 for(let r of records)for(let k of ['sales','cost','expense','refund'])total[k]+=r[k]
 total.net=total.sales-total.refund;total.spent=total.cost+total.expense;total.profit=total.net-total.spent;total.margin=total.net>0?100*total.profit/total.net:null
 return total
}
function byCompany(records){
 let groups=new Map()
 for(let r of records){let k=r.company.toLowerCase();if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 return [...groups.values()].map(a=>({company:a[0].company,...summary(a)})).sort((a,b)=>b.sales-a.sales||b.spent-a.spent)
}
function sampleLedger(){
 let data=[headers.slice(0,6).concat('Time')],names=['Harbor Foods','Cedar Market','North Coffee','Olive Kitchen','West End Deli']
 for(let i=0;i<60;i++){
 let d=new Date();d.setDate(d.getDate()-i)
 for(let j=0;j<5;j++){let v=650-j*105+(i*37+j*13)%120;data.push([iso(d),names[j],v,Math.round(v*(.51+j*.05)),40+(i+j)%50,j===4?55:5*(i%3),(10+j)+':30'].map(String))}
 }
 return {name:'Sample store',data}
}
const moneyDash=n=>n==null?'—':(n/100).toLocaleString('en-US',{style:'currency',currency:'USD'})
const percent=n=>n==null?'—':n.toFixed(1)+'%'
const palette=['#51d7ad','#86aaff','#c5a4ff','#ffbb70','#ee8999','#839098']
function dashboard(){
 document.body.classList.remove('open')
 let choices=state.chats.flatMap((c,i)=>c.versions[c.pos]?[{b:c.versions[c.pos],i}]:[]),demo=sampleLedger()
 let chosen=choices.find(o=>o.i===state.id)||choices[0]
 dialog('Business overview','<div class="dashbar"><select id="source" aria-label="Workbook">'+choices.map(o=>'<option value="'+o.i+'">'+esc(o.b.name)+' · #'+(o.i+1)+'</option>').join('')+'<option value="-1">Sample store · Demo</option></select><select aria-label="Company" id="company"></select></div><div class="dashbar"><div id="range">'+['Day','Week','Month','All dates','Custom','Hour'].map((v,i)=>'<button data-range="'+i+'">'+v+'</button>').join('')+'</div><label>From <input type="date" id="from"></label><label>To <input type="date" id="to"></label></div><div class="dashbar"><select aria-label="Hour" id="hour" hidden></select></div><details class="auditTools" id="tools"><summary>Workbook settings</summary><div class="dashbar"><button id="mapFields">Match columns</button><button id="template">New ledger</button><select id="sort" aria-label="Sort companies"><option value="sales">Sales · highest first</option><option value="profit">Profit · highest first</option><option value="loss">Profit · lowest first</option><option value="count">Transaction count</option><option value="company">Company · A–Z</option></select></div><div id="mapping" hidden></div></details><div id="report"></div><details class="auditTools"><summary>Export &amp; share</summary><div class="dashbar"><button id="pdf" class="dark">Download PDF</button><button id="xlsx">Excel report</button><button id="share">Share PDF</button><button id="update">Prepare update</button></div><small id="reportStatus"></small></details>')
 let b,map,raw,period=2,anchor,reportData
 $('update').onclick=()=>{if(reportData)brief(reportData,{id:+sel.value,map,company:$('company').value})}
 for(let type of ['pdf','xlsx','share'])$(type).onclick=async()=>{try{if(reportData)await exportReport(reportData,type)}catch(e){$('reportStatus').textContent=e.name==='AbortError'?'Sharing cancelled.':'Report unavailable. Try downloading the PDF.'}}
 for(let control of ['sort','company','hour'])$(control).onchange=report
 const sel=$('source');sel.value=chosen?.i??-1
 function sourceChanged(){
 b=choices.find(o=>o.i===+sel.value)?.b||demo
 map=mapping(b);$('mapping').hidden=true;refreshSource()
 }
 function refreshSource(){
 raw=ledger(b,map);let dates=raw?.records.map(r=>r.date).sort()||[]
 $('company').innerHTML='<option value="">All companies</option>'+byCompany(raw?.records||[]).map(g=>'<option>'+esc(g.company)+'</option>').join('')
 anchor=dates.at(-1)||iso(new Date());$('from').value=anchor;updatePeriod(2)
 }
 function updatePeriod(n){
 period=n;$('hour').hidden=n!==5;$('to').disabled=n===5
 let date=new Date((anchor||iso(new Date()))+'T12:00:00'),end=new Date(date)
 if(n===1){date.setDate(date.getDate()-(date.getDay()+6)%7);end=new Date(date);end.setDate(date.getDate()+6)}
 if(n===2){date.setDate(1);end=new Date(date.getFullYear(),date.getMonth()+1,0)}
 if(n===3){let dates=raw?.records.map(r=>r.date).sort()||[];date=new Date((dates[0]||iso(date))+'T12:00:00');end=new Date((dates.at(-1)||iso(date))+'T12:00:00')}
 if(n!==4){$('from').value=iso(date);$('to').value=iso(end)}
 if(n===5){let hours=raw?.records.filter(r=>r.date===$('from').value&&r.hour!==null).map(r=>r.hour)||[]
 $('hour').innerHTML=Array.from({length:24},(_,i)=>'<option value="'+i+'">'+String(i).padStart(2,'0')+':00 – '+String(i).padStart(2,'0')+':59</option>').join('')
 $('hour').value=hours[0]??0}
 for(let el of $('range').children)el.classList.toggle('selected',+el.dataset.range===n)
 report()
 }
 $('range').onclick=e=>{if(e.target.dataset.range)updatePeriod(+e.target.dataset.range)}
 $('from').onchange=()=>{anchor=$('from').value;updatePeriod(period===5?5:period>=3?4:period)};$('to').onchange=()=>updatePeriod(4)
 sel.onchange=sourceChanged
 $('template').onclick=()=>{closeDlg();state.chats.push(fresh());openChat(state.chats.length-1);stage({name:'Business ledger',data:[headers.slice(0,6).concat('Time')]},'Create Business ledger with columns Date, Company, Sales, Cost, Expenses, Refunds, Time');info('Apply the headers, then paste your rows. Use YYYY-MM-DD and 0 for no cost.')}
 $('mapFields').onclick=()=>{
 let el=$('mapping');el.hidden=!el.hidden
 el.innerHTML='<small>Use Sales, Cost and Expenses, or use Amount with Type. Amount alone cannot identify income.</small><div class="fields">'+headers.map((h,i)=>'<label>'+h+'<select><option value="-1">Unused</option>'+b.data[0].map((v,j)=>'<option value="'+j+'" '+(map[i]===j?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>').join('')+'</div><button id="applyMap" class="dark">Update report</button><small id="mapError"></small>'
 $('applyMap').onclick=()=>{let arr=[...el.querySelectorAll('select')].map(e=>+e.value),used=arr.filter(x=>x>=0)
 if(new Set(used).size!==used.length||arr.slice(2,6).some(v=>v>=0)&&arr.slice(6,8).some(v=>v>=0))return $('mapError').textContent='Use each column once and choose just one layout.'
 map=arr;el.hidden=true;refreshSource()}
 }
 function report(){
 const f=$('from').value,t=$('to').value,target=$('report')
 reportData=null;$('reportStatus').textContent=''
 for(let type of ['pdf','xlsx','share','update'])$(type).disabled=true
 let base=(b===demo?'<p class="notice">Demo only · Choose a workbook or create a ledger in Workbook settings.</p>':'')
 if(!raw){$('tools').open=true;target.innerHTML=base+'<p>Choose Match columns. Map a date and the sales or cost columns, or a Type with an Amount. For a new ledger use Date, Company, Sales, Cost, Expenses, Refunds.</p>';return}
 if(!f||!t||t<f){target.innerHTML='Check the date range.';return}
 let cname=$('company').value,rows=raw.records.filter(r=>r.date>=f&&r.date<=t&&(!cname||r.company.toLowerCase()===cname.toLowerCase()))
 if(period===5){if(rows.some(r=>r.hour===null)){target.innerHTML=base+'<p>Hourly reporting requires a valid Time for each transaction on this date. Use HH:MM.</p>';return}rows=rows.filter(r=>r.hour===+$('hour').value)}
 let s=summary(rows),groups=byCompany(rows)
 if(raw.bad.length)base+='<p class="notice">Partial data · skipped '+raw.bad.length+' rows. Check rows '+raw.bad.slice(0,10).join(', ')+'.</p>'
 if(!rows.length){target.innerHTML=base+'<p>No valid records in this period.</p>';return}
 let complete=raw.hasSales&&raw.hasCost&&!raw.bad.length&&!rows.some(r=>r.incomplete)&&(!raw.typed||[2,3].every(n=>rows.some(r=>(n===2?aliases[2]:aliases[3].concat(aliases[4])).includes(r.kind))))
 if(!complete&&['profit','loss'].includes($('sort').value))$('sort').value='sales'
 for(let opt of $('sort').options)if(['profit','loss'].includes(opt.value))opt.disabled=!complete
 if(!complete)base+='<p class="notice">Profit unavailable. Check sales and costs, enter explicit zeros for empty amounts and fix invalid rows.</p>'
 let metric=(name,v,note,cls='')=>'<div><small>'+name+'</small><strong class="'+cls+'">'+v+'</strong><small>'+note+'</small></div>'
 let html='<div class="kpis">'+metric('Net sales',moneyDash(raw.hasSales?s.net:null),'Refunds '+moneyDash(s.refund))+metric('Total costs',moneyDash(raw.hasCost?s.spent:null),'Cost + expenses')+metric('Operating result',moneyDash(complete?s.profit:null),'After recorded costs',complete?s.profit<0?'loss':'gain':'')+metric('Profit margin',percent(complete?s.margin:null),rows.length+(rows.length===1?' transaction':' transactions'))+'</div>'
 const seen=new Set(),dupes=[],incomplete=[]
 for(const v of rows){
 const k=JSON.stringify([v.date,v.hour,v.company.toLowerCase(),v.sales,v.cost,v.expense,v.refund,v.kind])
 if(seen.has(k))dupes.push(v.row)
 seen.add(k)
 if(v.incomplete)incomplete.push(v.row)
 }
 const checks=[['Skipped rows in workbook',raw.bad],['Missing values in selection',incomplete],['Possible repeats in selection',dupes]]
 const issues=checks.reduce((n,[,list])=>n+list.length,0)
 html+='<details class="auditTools"><summary>Review entries · '+(issues?issues+' flags':'No flags')+'</summary>'+checks.map(([label,list])=>'<p>'+label+' · '+(list.length?'Rows '+list.join(', '):'None')+'</p>').join('')+'<small>Matching dates, hours, companies and amounts can be legitimate repeats. No rows are removed by this check.</small></details>'
 let slices=groups.slice(0,5);if(groups.length>5)slices.push({company:'Other',sales:groups.slice(5).reduce((n,g)=>n+g.sales,0)})
 let start=0,gradient=slices.map((g,i)=>{let end=start+100*g.sales/(s.sales||1),v=palette[i]+' '+start+'% '+end+'%';start=end;return v}).join(',')
 html+='<div class="graphs"><div><b>Sales mix by company</b>'+(s.sales&&raw.hasCompany?'<div class="chart"><div class="donut" style="background:conic-gradient('+gradient+')"><span>'+groups.length+'<small>'+(groups.length===1?'Company':'Companies')+'</small></span></div><div class="legend">'+slices.map((g,i)=>'<div><i style="background:'+palette[i]+'"></i><span>'+esc(g.company)+'</span><b>'+percent(g.sales*100/s.sales)+'</b></div>').join('')+'</div></div>':'<p>Map Company and Sales to see shares.</p>')+'</div><div><b>Income &amp; costs</b>'+[['Gross sales',s.sales],['Refunds',s.refund],['Direct cost',s.cost],['Expenses',s.expense]].map(([k,v],i)=>'<div class="barline">'+k+'<b>'+moneyDash(v)+'</b></div><div class="track"><i style="width:'+100*v/Math.max(1,s.sales,s.refund,s.cost,s.expense)+'%;background:'+palette[i]+'"></i></div>').join('')+'</div></div>'
 let order=$('sort').value
 groups.sort((x,y)=>order==='loss'?x.profit-y.profit:order==='company'?x.company.localeCompare(y.company):y[order]-x[order])
 let label=['Daily','Weekly','Monthly','All','Custom','Hourly'][period]
 reportData={groups,s,complete,source:b.name,scope:cname||'All companies',label,from:f,to:t,hour:period===5?String($('hour').value).padStart(2,'0'):'',sample:b===demo,skipped:raw.bad.length,hasSales:raw.hasSales,hasCost:raw.hasCost}
 for(let type of ['pdf','xlsx','share','update'])$(type).disabled=false
 reportData.change=salesChange(reportData,raw.records,cname)
 if(reportData.change!=null)html+='<p class="notice">Net sales vs. previous period · '+(reportData.change>0?'+':'')+percent(reportData.change)+'</p>'
 html+='<details class="auditTools"><summary>Company performance · '+groups.length+'</summary><div class="scroll"><table><thead><tr>'+['Company','Transactions','Gross sales','Refunds','Costs','Profit','Margin','Sales share'].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+groups.map(g=>'<tr>'+[esc(g.company),g.count,moneyDash(raw.hasSales?g.sales:null),moneyDash(g.refund),moneyDash(raw.hasCost?g.spent:null),moneyDash(complete?g.profit:null),percent(complete?g.margin:null),percent(s.sales?100*g.sales/s.sales:null)].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>'
 target.innerHTML=base+html+'<details class="auditTools"><summary>How totals are calculated</summary><p><small>USD · Selected saved workbook only. Dates use YYYY-MM-DD or MM/DD/YYYY. Profit = sales − refunds − direct costs − expenses. Margin = profit ÷ net sales. Costs stay with their recorded company. Unassigned expenses are not allocated. Only supplied columns are counted.</small></p></details>'
 }
 sourceChanged()
}
if(typeof module!=='undefined')module.exports={ledger,summary,byCompany,sampleLedger}
