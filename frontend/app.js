const $=id=>document.getElementById(id),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'), money=n=>'$'+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),sum=a=>a.reduce((n,r)=>n+r[3]+r[4],0)
const paths={menu:'M3 6H21M3 12H16M3 18H21',pen:'M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10',gear:'M3 6H10M15 6H21M3 18H6M11 18H21M10 3H15V9H10ZM6 15H11V21H6Z',star:'M10 3Q10 12 1 13Q10 13 10 22Q11 13 20 13Q11 12 10 3ZM19 1V8M15.5 4.5H22.5',grid:'M3 4H21V20H3ZM3 10H21M3 15H21M10 4V20',clock:'M3 10A9 9 0 1 1 4 17M3 4V10H9M12 7V12L16 14',down:'M12 3V16M6 10L12 16L18 10M4 16V21H20V16',undo:'M4 10H15A5 5 0 0 1 15 20H10M10 4L4 10L10 16',info:'M3 12A9 9 0 1 0 21 12A9 9 0 1 0 3 12M12 11V17M12 7V7.3',plus:'M12 4V20M4 12H20',link:'M9 15L15 9M7 11L4 14A4.3 4.3 0 0 0 10 20L13 17M11 7L14 4A4.3 4.3 0 0 1 20 10L17 13',clip:'M8 13L16 5A2.5 2.5 0 0 1 20 9L10 19A5 5 0 0 1 3 12L13 2M17 12L10 19',mic:'M9 5A3 3 0 0 1 15 5V11A3 3 0 0 1 9 11ZM5 10A7 7 0 0 0 19 10M12 17V22M9 22H15',up:'M12 20V4M5 11L12 4L19 11',tick:'M4 12L10 18L20 6'}
const icon=k=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="1.9"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i))
const base=['Costco','Target','Shell','Staples','Whole Foods','Walmart','FedEx','Target','Shell','Costco'].map((v,i)=>[i+1,v,['Inventory','Supplies','Fuel','Office','Groceries','Supplies','Shipping','Office','Fuel','Inventory'][i],[20415,3610,5700,8250,13580,2940,1700,7300,4540,32900][i],[1520,288,0,660,0,235,0,584,0,0][i]])
const sample=()=>[[12,'Walmart','Supplies',7850,628],[12,'Costco','Inventory',16200,1296],[12,'Staples','Office',null,345]]
const blank=()=>({name:'New chat',msgs:[],links:[],pending:[],draft:'',created:Date.now()})
let db={list:[blank()],id:0,history:[],log:[],cursor:0}
try{db=JSON.parse(localStorage.sheetDemo2)||db}catch{}
if(!db.log){
 db.log=[];db.history=db.history.filter(h=>!h.undone);let prev=[]
 for(let h of db.history){h.before=prev;h.after=prev.concat(h.rows);prev=h.after;h.label='Imported batch';db.log.push({...h})}
 db.cursor=db.history.length
}
const chat=()=>db.list[db.id], extra=()=>db.history[db.cursor-1]?.after||[],rows=()=>base.concat(extra()), last=()=>db.history[db.cursor-1]
function save(){try{localStorage.sheetDemo2=JSON.stringify(db)}catch{document.querySelector('.bottom small').textContent='Storage unavailable · changes in memory only'}}
const when=t=>t?new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'Earlier'
function log(label,info={}){db.log.push({label,at:Date.now(),id:db.id,...structuredClone(info)});save()}
function titleFor(m){let c=chat();if(c.name==='New chat'&&!c.named)c.name=m.replace(/\s+/g,' ').slice(0,52)}
function command(m){titleFor(m==='sample'?'Sample receipts':m);chat().msgs.push(['user',m,Date.now()]);log('Command',{command:m})}
function tab(x){document.body.classList.toggle('sheet',x)}
function grid(){
 let a=rows(),t='<thead><tr><th></th>'+[...'ABCDEF'].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead>'
 function line(n,cells,cls=''){t+='<tr class="'+cls+'"><th>'+n+'</th>'+cells.map(v=>'<td tabindex="0">'+esc(v)+'</td>').join('')+'</tr>'}
 line(1,['Date','Vendor','Category','Subtotal','Tax','Total'],'head')
 a.forEach(([d,v,c,s,t],i)=>line(i+2,['Dec '+d+', 2026',v,c,money(s),money(t),money(s+t)],i>=base.length?'added':''))
 line(a.length+2,['','Total','','','',money(sum(a))],'total')
 for(let i=a.length+3;i<Math.max(33,a.length+8);i++)line(i,Array(6).fill(''))
 $('table').innerHTML=t;$('status').textContent=a.length+' entries';$('total').textContent='Total  '+money(sum(a));$('undo').disabled=!last();$('redo').disabled=db.cursor===db.history.length
}
function render(bottom=false){
 save();grid();let c=chat(),a=c.pending||[]
 $('title').textContent=c.name
 $('thread').innerHTML=c.links.map(i=>'<button class="outline" data-action="switchTo('+i+')">'+icon('link')+esc(db.list[i].name)+'</button>').join('')+c.msgs.map(([who,m,t],i)=>who==='user'?'<div class="bubble">'+esc(m)+'</div><div class="meta"><small>'+when(t)+'</small><button class="tiny" data-action="reuse('+i+')">Edit &amp; resend</button></div>':'<div class="row violet">'+icon('star')+'<b>Sheet AI</b><small>'+when(t)+'</small></div><div class="answer">'+esc(m)+'</div>').join('')+
 (a.length?'<div class="panel"><div class="row"><b>Receipt review</b><span class="tag">Dec 2026</span></div>'+a.map(([d,v,k,s,t],i)=>'<div class="item '+(s===null?'warn':'')+'"><button style="text-align:left;justify-content:start;padding:0" class="grow" data-action="edit('+i+')"><span class="check">'+(s===null?'!':icon('tick'))+'</span><div>'+esc(v)+'<small>'+(s===null?'Confirm total':esc(k)+' · Dec '+d)+'</small></div></button>'+(s===null?'<input id="amount" aria-label="Staples total" inputmode="decimal" placeholder="$46.57" data-refresh>':'<b>'+money(s+t)+'</b>')+'</div>').join('')+'<div class="row"><small id="label"></small><b class="amount" id="amountTotal"></b></div><div style="padding-top:0"><button class="primary" id="apply" data-action="apply()">Add '+a.length+' to demo sheet →</button><button class="sub" data-action="discard()">Discard</button><button class="sub" data-action="transfer()">Copy for Excel</button><small>Tap a vendor to edit</small></div></div>':(c.msgs.length?'<div><button class="outline" data-action="edit(-1)">+ Add entry</button> <button class="outline" data-action="historyUI(db.id)">Chat history</button> <button class="outline" data-action="transfer(true)">Copy latest to Excel</button></div>':welcome()))
 $('msg').value=c.draft||''
  if(a.length){if($('amount'))$('amount').value=c.amount||'';refresh()};if(bottom)$('thread').scrollTop=$('thread').scrollHeight
}
function value(x){return /^\d{1,7}(\.\d{1,2})?$/.test(x)?Math.round(+x*100):NaN}
function ready(){
 let a=structuredClone(chat().pending||[]),x=$('amount')
 for(let r of a)if(r[3]===null){let n=value(x.value.trim().replace(/^\$/,''));if(!(n>r[4]))return [];r[3]=n-r[4]}
 return a
}
function duplicate(a){let seen=new Set();for(let r of [...rows(),...a]){let k=JSON.stringify([r[0],r[1].trim().toLowerCase(),r[3]+r[4]]);if(seen.has(k))return true;seen.add(k)}return false}
function refresh(){if($('amount')){chat().amount=$('amount').value;save()}let a=ready(),dup=duplicate(a);$('apply').disabled=!a.length||dup;$('label').textContent=dup?'Possible duplicate · edit first':a.length?'Batch total':'2 confirmed · 1 unclear';$('amountTotal').textContent=money(sum(a.length?a:chat().pending.filter(r=>r[3]!==null)))}
function say(m){chat().msgs.push(['bot',m,Date.now()]);log('Reply',{text:m});render(true)}
function discard(){log('Discarded draft',{batch:chat().pending});chat().pending=[];chat().amount='';say('Draft discarded. Expenses is unchanged.')}
function commit(label,after,batch=[]){
 let h={label,before:extra(),after,batch,id:db.id,at:Date.now()}
 db.history.splice(db.cursor);db.history.push(h);db.cursor++;log(label,h);closeBox();say(label+' · Expenses now totals '+money(sum(rows()))+'.')
}
function apply(){let a=ready();if(!a.length||duplicate(a))return;if(chat().amount)log('Confirmed receipt total',{batch:a,text:chat().amount});chat().pending=[];chat().amount='';commit('Added '+a.length+' entries · '+money(sum(a)),extra().concat(a),a);$('table').querySelector('.total').scrollIntoView({block:'nearest'})}
function undo(){revert(false)}
function modal(name,content){$('modal').innerHTML='<div class="row"><h3 class="grow">'+esc(name)+'</h3><button data-action="closeBox()">✕</button></div>'+content;$('modal').showModal()}
function closeBox(){$('modal').close()}
function stage(a,title='Add expense',review=false){
 if(chat().pending?.length)return say('Finish or discard the current draft first.')
 titleFor(title);chat().pending=a;chat().amount='';log('Draft ready',{batch:a,text:title});render(true)
 if(!review&&$('mode').selectedIndex&&a.every(r=>r[3]!==null)&&!duplicate(a))apply()
}
function edit(i,oldRow){let r=oldRow||chat().pending?.[i]||[12,'','Supplies',null,0];modal('Receipt details','<form id="entry">'+['Day in December','Vendor','Category','Total including tax ($)','Tax ($)'].map((l,k)=>'<p>'+l+'<br><input required maxlength="32" value="'+esc([r[0],r[1],r[2],r[3]===null?'':((r[3]+r[4])/100).toFixed(2),(r[4]/100).toFixed(2)][k])+'"></p>').join('')+'<small id="err"></small><button class="primary">Save entry</button></form>');$('entry').onsubmit=e=>{e.preventDefault();let [d,v,k,s,t]=Array.from($('entry').querySelectorAll('input'),x=>x.value.trim());let a=[+d,v,k,value(s)-value(t),value(t)];if(!valid(a))return $('err').textContent='Check date, name and amounts.';if(oldRow)return proposeReplacement(oldRow,a);closeBox();if(i<0)stage([a],'Expense · '+v);else{let old=chat().pending[i];chat().pending[i]=a;log('Edited draft',{batch:chat().pending,text:describe([old])+' → '+describe([a])});render(true)}}}
function valid([d,v,k,s,t]){return Number.isInteger(d)&&d>0&&d<=31&&v&&k&&v.length<=32&&k.length<=32&&s>0&&t>=0}
function askTotal(){say('Expenses total '+money(sum(rows()))+' across '+rows().length+' entries.')}
function send(){let m=$('msg').value.trim();if(!m)return;chat().draft='';command(m);$('msg').value='';if(/^(total|মোট|show total|মোট কত)[?]?$/i.test(m))askTotal();else if(/^(undo|ফিরিয়ে নাও)$/i.test(m)&&last())historyUI();else if(/^sample$/i.test(m))stage(sample(),'Sample receipts');else say('Demo commands: total, মোট, sample, undo. For a new expense, choose Add entry.')}
$('msg').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}}
function attach(){modal('Attach files','<p>Import CSV or preview a receipt image. PDF and image extraction are planned.</p><input type="file" id="file" accept=".csv,image/*,.pdf"><p><small>CSV format, one entry per line<br>day,vendor,category,subtotal,tax<br>13,Target,Office,20.00,1.60</small></p><div id="preview"></div><button class="primary" data-action="closeBox();edit(-1)">Enter manually</button>');$('file').onchange=async e=>{let f=e.target.files[0];if(!f)return;let box=$('preview');if(f.type.startsWith('image/')){let im=new Image();im.src=URL.createObjectURL(f);im.onload=()=>URL.revokeObjectURL(im.src);box.replaceChildren(im);return}if(!/\.csv$/i.test(f.name)||f.size>50000)return box.textContent='Only small CSV files can be imported.';let a=(await f.text()).trim().split(/\r?\n/).filter(l=>!/^day,/i.test(l)).map(l=>{let [d,v,k,s,t,...extra]=l.split(',').map(x=>x.trim());return [+d,v,k,value(s),extra.length?NaN:value(t)]});if(!a.length||!a.every(valid))return box.textContent='Check CSV columns or amounts.';closeBox();stage(a,f.name)}}
function voice(){modal('Voice preview','<p>Sample transcripts only. No microphone is active.</p>'+['মোট কত','Show total'].map(m=>'<button class="item" data-action="transcript(this)">'+m+'</button>').join(''))}
function help(){modal('Try Sheet AI','<p>Select Review sample receipts. Enter <b>46.57</b> for the unclear sample, then add the batch. Open History to undo it.</p><p>Choose New chat to start. Open Chats to link a conversation. All chats share one simulated workbook. Auto-apply works for completed manual or CSV entries.</p><p>Commands: total, মোট, sample, undo. Voice is simulated. No real Excel connection or AI. Data stays in this browser.</p><button class="outline" data-action="resetDemo()">Reset demo</button>')}
function download(){let csv=['Date,Vendor,Category,Subtotal,Tax,Total',...rows().map(([d,v,c,s,t])=>['2026-12-'+String(d).padStart(2,'0'),v,c,...[s,t,s+t].map(x=>(x/100).toFixed(2))].map(x=>'"'+(/^[=+@-]/.test(x)?"'":'')+x.replaceAll('"','""')+'"').join(','))].join('\r\n');let el=document.createElement('a');el.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));el.download='Expenses.csv';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),3000)}
$('drag').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);e.target.onpointermove=x=>document.body.style.setProperty('--width',Math.max(340,innerWidth-x.clientX-14)+'px');e.target.onpointerup=()=>e.target.onpointermove=null}
function welcome(){return '<div class="intro"><i>'+icon('star')+'</i><h2>What can I help with?</h2><p>Working in Store expenses · Expenses</p>'+[['clip','Review sample receipts',"quick('sample')"],['plus','Add an expense','edit(-1)'],['grid','Check my total',"quick('Show total')"]].map(([i,t,a])=>'<button data-action="'+a+'">'+icon(i)+t+'<span>'+icon('up')+'</span></button>').join('')+'</div>'}
function quick(m){$('msg').value=m;send()}
$('msg').oninput=()=>{chat().draft=$('msg').value;save()}
function reuse(i){prefill(chat().msgs[i][1])}
function prefill(m){chat().draft=m;$('msg').value=m;save();$('msg').focus()}
function switchTo(i){$('mode').selectedIndex=0;db.id=i;closeBox();render(true);tab(false)}
function newChat(){if(chat().msgs.length||chat().pending?.length||chat().draft||chat().named||chat().links.length){db.list.push(blank());db.id=db.list.length-1;log('New chat')}switchTo(db.id);$('msg').focus()}
function renameChat(i){modal('Rename chat','<form id="rename"><input aria-label="Chat name" maxlength="60" required id="newname" value="'+esc(db.list[i].name)+'"><button class="primary">Save name</button></form>');$('newname').select();$('rename').onsubmit=e=>{e.preventDefault();let n=$('newname').value.trim();if(!n)return;let c=db.list[i];log('Renamed chat',{id:i,text:c.name+' → '+n});c.name=n;c.named=true;closeBox();render()}}
function chats(link=false){modal(link?'Link a chat':'Chats',(link?'<p>Pin a shortcut to another conversation.</p>':'<button class="primary" data-action="newChat()">+ New chat</button><button data-action="chats(true)">'+icon('link')+'Link a chat</button><button data-action="historyUI(db.id)">Chat history</button>')+db.list.map((c,i)=>link&&i===db.id?'':'<div class="row"><button class="item grow" data-action="'+(link?'linkTo':'switchTo')+'('+i+')"><div class="grow">'+esc(c.name)+'<small>'+(i===db.id?'Current · ':chat().links.includes(i)?'Linked · ':'')+(c.created?new Date(c.created).toLocaleDateString():'Earlier')+'</small></div></button>'+(link?'':'<button title="Rename" aria-label="Rename" data-action="renameChat('+i+')">'+icon('pen')+'</button>')+'</div>').reverse().join('')+(link&&db.list.length===1?'<small>Create another chat to link it here.</small>':''))}
function linkTo(i){let c=chat(),exists=c.links.includes(i);c.links=exists?c.links.filter(j=>j!==i):[...c.links,i];log(exists?'Unlinked chat':'Linked chat',{text:db.list[i].name});closeBox();render()}
function describe(a){return a.map(([d,v,k,s,t])=>'Dec '+d+' · '+v+' · '+k+' · '+(s===null?'Unconfirmed':money(s+t))+' (tax '+money(t)+')').join('\n')}
function compare(before,after){
 let diff=(a,b)=>a.filter(r=>!b.some(x=>JSON.stringify(x)===JSON.stringify(r)))
 return '<div class="change"><b>Store expenses → Expenses</b><small>Entire workbook · all chats</small><p>'+money(sum(base.concat(before)))+' → '+money(sum(base.concat(after)))+'</p>'+[['Remove',diff(before,after)],['Add',diff(after,before)]].map(([k,a])=>a.length?'<b>'+k+'</b><p>'+esc(describe(a))+'</p>':'').join('')+'</div>'
}
function revert(redo){let h=redo?db.history[db.cursor]:last();if(!h)return;let label=redo?'Redo':'Undo',before=extra(),after=redo?h.after:h.before
 modal(label+' change?', '<p>'+esc(db.list[h.id].name)+'</p>'+compare(before,after)+'<button class="primary" id="confirmChange">Confirm '+label.toLowerCase()+'</button><button data-action="closeBox()">Cancel</button>')
 $('confirmChange').onclick=()=>{db.cursor+=redo?1:-1;log(label,{id:h.id,before,after});closeBox();render(true)}
}
function restore(i,key){let after=db.log[i][key];modal('Restore workbook?',compare(extra(),after)+'<p>This replaces entries across all chats. Your history stays available.</p><button class="primary" id="restoreBtn">Restore this version</button><button data-action="historyUI()">Back</button>');$('restoreBtn').onclick=()=>commit('Restored version',after)}
function resume(i){let h=db.log[i];switchTo(h.id);if(h.command)prefill(h.command)}
function restage(i){let h=db.log[i];switchTo(h.id);stage(structuredClone(h.batch),'Review saved entries',true)}
function historyUI(filter=-1){
 let day='',out=''
 for(let i=db.log.length-1;i>=0;i--){
 let h=db.log[i];if(filter>=0&&filter!==h.id)continue
 let d=new Date(h.at).toLocaleDateString([],{weekday:'short',month:'short',day:'numeric',year:'numeric'})
 if(d!==day){day=d;out+='<h4>'+d+'</h4>'}
 out+='<details><summary>'+esc(h.label)+'<small>'+esc(db.list[h.id].name)+' · '+when(h.at)+'</small></summary><p>'+esc(h.command||h.text||'')+'</p>'+(h.before?compare(h.before,h.after)+'<button class="outline" data-action="restore('+i+',\'before\')">Restore before</button> <button class="outline" data-action="restore('+i+',\'after\')">Restore after</button>':h.batch?'<p>'+esc(describe(h.batch))+'</p>':'')+'<div><button class="violet" data-action="resume('+i+')">'+(h.command?'Edit &amp; resend':'Continue chat')+'</button>'+(h.batch?.length&&h.after?h.batch.map((r,j)=>'<button class="tiny" data-action="replaceRow('+i+','+j+')">Replace '+esc(r[1])+'</button>').join(''):'')+(h.batch?.length?'<button data-action="restage('+i+')">Review again</button>':'')+'</div></details>'
 }
 modal('History','<select aria-label="Filter by chat" data-filter><option value="-1">All chats</option>'+db.list.map((c,i)=>'<option value="'+i+'" '+(filter===i?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select><div class="row"><button data-action="undo()" '+(!last()?'disabled':'')+'>Undo</button><button data-action="revert(true)" '+(db.cursor===db.history.length?'disabled':'')+'>Redo</button></div>'+(out||'<p>No activity yet.</p>'))
}
function settings(){modal('Settings', (location.protocol==='https:'?'<p><a href="SheetAI.zip" download>Download Chrome extension &amp; offline app</a></p>':'')+'<button class="item" data-action="connections()">Connections <span class="grow"></span>›</button><button class="item" data-action="chats(true)">Linked chats <span class="grow"></span>›</button><button class="item" data-action="plans()">Plan <span class="grow"></span>Free ›</button><button class="item" data-action="help()">Guide &amp; local data <span class="grow"></span>›</button><p><small>History is stored in this browser. Use sample data only.</small></p>')}
function plans(){modal('Your plan','<div class="change"><b>Free · Current</b><p>Local chats, expense review, history, undo and CSV export.</p></div><h4>Planned integrations</h4><p>Excel sync, receipt recognition and voice transcription. Providers may charge separately.</p><button data-action="settings()">← Settings</button>')}
function connections(){modal('Connections','<button class="item" data-action="provider(0)">Microsoft Excel <span class="grow"></span>Preview ›</button><button class="item" data-action="provider(1)">AI provider <span class="grow"></span>Preview ›</button><button class="item" data-action="attach()">Import CSV <span class="grow"></span>Local ›</button><button data-action="settings()">← Settings</button>')}
function provider(n){modal(n?'AI provider':'Microsoft Excel','<p>Setup preview only. No credentials or permissions are collected.</p>'+(n?'<label>API key<input disabled placeholder="Demo only · do not paste secrets"></label><p><a target="_blank" rel="noopener" href="https://platform.openai.com/api-keys">Open provider key settings</a></p>':'<div class="change">Store expenses → Expenses<small>Sample workbook · review before writing</small></div><button class="primary" data-action="consent()">Auto-connect preview</button>')+'<button data-action="connections()">← Connections</button>')}
function consent(){modal('Connection preview','<p>In the live version, sign in with Microsoft, choose a workbook and approve access. Your organization may require admin approval.</p><button class="primary" data-action="connections()">Return to connections</button>')}
render()
function transcript(el){prefill(el.textContent);closeBox()}
function resetDemo(){if(confirm('Clear all local chats and demo changes?')){localStorage.removeItem('sheetDemo2');location.reload()}}
function transfer(latest=false){
 let h=db.history.slice(0,db.cursor).findLast(x=>x.id===db.id&&x.batch?.length&&x.batch.every(r=>extra().some(y=>JSON.stringify(y)===JSON.stringify(r))))
 let a=latest?h?.batch:ready()
 if(!a?.length||(!latest&&duplicate(a)))return modal('Copy for Excel','<p>Review the amount and duplicates, or add a batch in this chat first.</p>')
 let text=a.map(([d,v,c,s,t])=>['2026-12-'+String(d).padStart(2,'0'),v,c,...[s,t,s+t].map(n=>(n/100).toFixed(2))].map(x=>x.replace(/[\r\n\t]/g,' ').replace(/^([\s]*[=+@-])/,"'$1")).join('\t')).join('\n')
 modal('Copy for Excel','<div class="change"><b>'+a.length+' rows · '+money(sum(a))+'</b><p>'+esc(describe(a))+'</p></div><p>Date · Vendor · Category · Subtotal · Tax · Total</p><p>Choose your workbook and the first empty cell in Excel, then paste. This demo cannot undo changes in Excel.</p><textarea id="tsv" readonly aria-label="Excel rows"></textarea><button class="primary" id="copyRows">Copy rows</button>')
 $('tsv').value=text;$('copyRows').onclick=async()=>{try{await navigator.clipboard.writeText(text);log('Copied for Excel',{batch:a});$('copyRows').textContent='Copied · paste in Excel'}catch{$('tsv').select();$('copyRows').textContent='Use Ctrl+C to copy'}}
}
function replaceRow(i,j){
 let h=db.log[i],r=h.batch[j]
 if(!extra().some(y=>JSON.stringify(y)===JSON.stringify(r)))return modal('Entry unavailable','This row is no longer in Expenses. Check the latest version.')
 switchTo(h.id);edit(-1,r)
}
function proposeReplacement(r,a){
 let i=extra().findIndex(y=>JSON.stringify(y)===JSON.stringify(r))
 if(i<0||JSON.stringify(r)===JSON.stringify(a)||duplicate([a])&&!(r[0]===a[0]&&r[1].toLowerCase()===a[1].toLowerCase()&&sum([r])===sum([a])))return $('err').textContent='Unchanged or duplicate entry.'
 let next=extra().slice();next[i]=a
 modal('Replace entry?',compare(extra(),next)+'<button class="primary" id="replaceBtn">Apply replacement</button><button data-action="closeBox()">Cancel</button>')
 $('replaceBtn').onclick=()=>commit('Replaced entry',next,[a])
}
const actions={transfer,replaceRow,transcript,resetDemo,apply,attach,chats,closeBox,connections,consent,discard,edit,help,historyUI,newChat,plans,provider,renameChat,restage,restore,resume,reuse,revert,settings,switchTo,undo,linkTo,quick,download,send,tab,voice}
document.addEventListener('click',e=>{
 let el=e.target.closest('[data-action]');if(!el)return
 for(let call of el.dataset.action.split(';')){
 let [,name,args]=call.match(/^(\w+)\((.*)\)$/)||[]
 if(!Object.hasOwn(actions,name))return
 actions[name](...(args?args.split(',').map(x=>x==='this'?el:x==='db.id'?db.id:x==='true'?true:x==='false'?false:x.startsWith("'")?x.slice(1,-1):Number(x)):[]))
 }
})
document.addEventListener('input',e=>{if(e.target.hasAttribute('data-refresh'))refresh()})
document.addEventListener('change',e=>{if(e.target.hasAttribute('data-filter'))historyUI(+e.target.value)})
