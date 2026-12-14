function previousMonth(at){
 let d=new Date(at),y=d.getFullYear(),m=d.getMonth()
 return [iso(new Date(y,m-1,1)),iso(new Date(y,m,0))]
}
function salesChange(d,rows,company){
 if(!d.hasSales||d.skipped||d.label==='All')return null
 let start=new Date(d.from+'T12:00:00'),end=new Date(d.to+'T12:00:00'),f,t,h=d.hour
 if(d.label==='Monthly')[f,t]=previousMonth(start)
 else if(h){start.setHours(+h-1);f=t=iso(start);h=String(start.getHours()).padStart(2,'0')}
 else{let days=Math.round((end-start)/86400000)+1;end.setTime(start.getTime());end.setDate(end.getDate()-1);start.setDate(start.getDate()-days);f=iso(start);t=iso(end)}
 let match=rows.filter(r=>r.date>=f&&r.date<=t&&(!company||r.company.toLowerCase()===company.toLowerCase())&&(!h||r.hour===+h))
 if(!match.length||match.some(r=>r.incomplete))return null
 let prev=summary(match).net
 return prev>0?100*(d.s.net-prev)/prev:null
}
function summaryText(d,p){
 let bn=p.lang==='bn',s=d.s,employee=p.role==='Team',finance=p.role==='Finance',friendly=p.tone==='Friendly',formal=p.tone==='Formal'
 let lines=[(d.sample?'[SAMPLE] ':'')+(bn?'স্টোরের হিসাব':'Store update')+' · '+periodText(d)]
 if(d.scope!=='All companies')lines.push(d.scope)
 if(friendly)lines.push(bn?'আসসালামু আলাইকুম।':'Hello, everyone.')
 if(formal)lines.push(bn?'নির্বাচিত সময়ের হিসাব নিচে দেওয়া হলো।':'Please review the period summary below.')
 lines.push((bn?'লেনদেন':'Transactions')+' · '+s.count)
 if(d.hasSales)lines.push((bn?'নিট বিক্রি':'Net sales')+' · '+moneyDash(s.net))
 if(d.change!=null)lines.push((bn?'আগের সময়ের তুলনায় বিক্রি':'Sales vs previous period')+' · '+(d.change>0?'+':'')+percent(d.change))
 if(employee)lines.push(bn?'শিফট শেষে বিক্রির হিসাব মিলিয়ে কোনো অমিল থাকলে জানান।':'Please reconcile the shift totals and flag any discrepancies.')
 else{
 if(finance)lines.push((bn?'মোট বিক্রি ও ফেরত':'Gross sales / refunds')+' · '+moneyDash(s.sales)+' / '+moneyDash(s.refund))
 if(d.hasCost)lines.push((bn?'নথিভুক্ত খরচ':'Recorded costs')+' · '+moneyDash(s.spent))
 if(d.complete)lines.push((bn?'লাভ বা লোকসান':'Profit / loss')+' · '+moneyDash(s.profit)+(s.margin==null?'':' ('+percent(s.margin)+')'))
 else lines.push(bn?'অসম্পূর্ণ তথ্যের কারণে লাভ হিসাব করা হয়নি।':'Profit unavailable · incomplete records.')
 }
 if(d.skipped)lines.push((bn?'বাদ পড়া সারি':'Excluded rows')+' · '+d.skipped)
 if(friendly)lines.push(bn?'ধন্যবাদ।':'Thank you.')
 return lines.join('\n')
}
function brief(d,config,pref={role:'Manager',tone:'Concise',lang:isBn()?'bn':'en'}){
 function choices(id,label,list,chosen){return '<label>'+label+'<select id="'+id+'">'+list.map(([v,t])=>'<option value="'+v+'" '+(chosen===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'}
 dialog('Prepare update','<div class="prefs">'+choices('audience','Audience',[['Manager','Store manager'],['Finance','Finance team'],['Team','Store employees']],pref.role)+choices('tone','Tone',[['Concise','Concise'],['Formal','Formal'],['Friendly','Friendly']],pref.tone)+choices('lang2','Language',[['en','English'],['bn','বাংলা']],pref.lang)+'</div><textarea id="message" aria-label="Message preview" rows="9"></textarea><div class="row"><button id="wa" class="dark">Open WhatsApp</button><button id="copyMsg">Copy</button></div><small>Review before sending. WhatsApp receives the message when opened. Choose the recipient there.</small><small id="reportStatus"></small><div id="reportFiles" class="row"><button id="makePdf">PDF report</button><button id="makeExcel">Excel report</button></div><small>Full reports contain financial details. Share only with authorized recipients.</small>'+(config&&!d.sample?'<button id="scheduleBrief" class="pill">Schedule report</button>':''))
 const options=()=>({role:$('audience').value,tone:$('tone').value,lang:$('lang2').value})
 const refresh=()=>{$('message').value=summaryText(d,options());$('reportFiles').style.display=$('audience').value==='Team'?'none':'flex'}
 for(let id of ['audience','tone','lang2'])$(id).onchange=refresh
 refresh()
 $('wa').onclick=()=>{let t=$('message').value.trim();if(t&&confirm('Open this draft in WhatsApp? Check the recipient before sending.'))window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank','noopener,noreferrer')}
 $('copyMsg').onclick=async()=>{try{await navigator.clipboard.writeText($('message').value);$('reportStatus').textContent='Message copied.'}catch{$('message').select();$('reportStatus').textContent='Use Ctrl+C or Copy.'}}
 $('makePdf').onclick=()=>exportReport(d,'pdf');$('makeExcel').onclick=()=>exportReport(d,'xlsx')
 if($('scheduleBrief'))$('scheduleBrief').onclick=()=>scheduleBrief(d,config,options())
}
function scheduleBrief(d,config,pref){
 dialog('Schedule report','<p>'+esc(d.source)+' · '+esc(d.scope)+' · '+esc(pref.role)+'</p><form id="briefForm"><label>Frequency<select id="freq"><option>Once · selected period</option><option>Monthly · previous calendar month</option></select></label><label>First run · local time<input type="datetime-local" required id="runDate"></label><p><small>Uses the latest applied workbook and selected message style. Custom text is not reused. Monthly reports run on the first day of each month. Keep Sheet AI open. You send the WhatsApp draft yourself.</small></p><small id="issue"></small><button class="dark">Schedule report</button></form>')
 const dt=x=>iso(x)+'T'+String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0')
 $('runDate').value=dt(new Date(Date.now()+600000))
 $('freq').onchange=()=>{let n=new Date();if($('freq').selectedIndex)$('runDate').value=dt(new Date(n.getFullYear(),n.getMonth()+1,1,9))}
 $('briefForm').onsubmit=e=>{
 e.preventDefault();let time=new Date($('runDate').value),monthly=!!$('freq').selectedIndex
 if(!(time>Date.now())||monthly&&time.getDate()!==1)return $('issue').textContent='Choose a future time. Monthly runs start on day 1.'
 let b=state.chats[config.id].versions[state.chats[config.id].pos]
 jobs().push({report:true,id:config.id,time:+time,monthly,pref,config,header:b.data[0],title:(monthly?'Monthly':'Scheduled')+' report · '+b.name,mode:'Prepare draft',status:'Scheduled',from:d.from,to:d.to,hour:d.hour,label:d.label})
 save();planner()
 }
}
function prepareScheduled(t,c,ms){
 try{
 let b=c.versions[c.pos]
 if(!b||c.pending||JSON.stringify(t.header)!==JSON.stringify(b.data[0]))throw Error('Check the source columns or pending draft.')
 let raw=ledger(b,t.config.map),[from,to]=t.monthly?previousMonth(t.time):[t.from,t.to],hour=t.monthly?'':t.hour,company=t.config.company
 let rows=raw.records.filter(r=>r.date>=from&&r.date<=to&&(!company||company.toLowerCase()===r.company.toLowerCase())&&(!hour||r.hour===+hour))
 if(!rows.length||raw.bad.length||rows.some(r=>r.incomplete))throw Error('Missing or invalid records. Review the source workbook.')
 let complete=raw.hasSales&&raw.hasCost&&(!raw.typed||[2,3].every(n=>rows.some(r=>(n===2?aliases[2]:aliases[3].concat(aliases[4])).includes(r.kind))))
 let d={groups:byCompany(rows),s:summary(rows),complete,source:b.name,scope:company||'All companies',label:t.monthly?'Monthly':t.label,from,to,hour,sample:false,skipped:0,hasSales:raw.hasSales,hasCost:raw.hasCost}
 d.change=salesChange(d,raw.records,company);t.prepared=d;t.status='Report ready'
 }catch(e){t.status='Needs review';t.reason=e.message}
 if(t.monthly){
 let date=new Date(t.time)
 do{date.setMonth(date.getMonth()+1)}while(date.getTime()<=ms)
 jobs().push({...t,prepared:null,reason:'',time:+date,status:'Scheduled'})
 t.monthly=false
 }
}
