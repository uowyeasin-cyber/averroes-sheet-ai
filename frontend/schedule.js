function jobsIndex(t){return typeof state==='undefined'?-1:jobs().indexOf(t)}
function jobs(){return state.jobs??=[]}
const datetime=t=>new Date(t).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})
function taskBadge(){
 const due=jobs().filter(t=>['Due','Needs review','Preview ready','Report ready'].includes(t.status))
 $('due').textContent=due.length||''
}
function planner(){
 document.body.classList.remove('open');$('alertTask').hidden=true
 let list=jobs().map((t,i)=>({t,i})).sort((a,b)=>a.t.time-b.t.time)
 dialog('Reminders & tasks','<div class="row">'+button('noop','+ Reminder','','dark')+button('noop','+ Schedule task','','pill')+'</div><p><small>Times use '+esc(Intl.DateTimeFormat().resolvedOptions().timeZone)+'. Keep Sheet AI open. Late tasks require review. Schedules stay on this device.</small></p><button id="notifyBtn">Enable browser alerts</button><small id="perm"></small><div id="jobs"></div>')
 let buttons=$('modal').querySelectorAll('[data-a=noop]')
 buttons[0].onclick=()=>createJob(false);buttons[1].onclick=()=>createJob(true)
 const status=$('perm')
 $('notifyBtn').onclick=async()=>{status.textContent=await enableAlerts()}
 $('jobs').innerHTML=list.map(({t,i})=>'<div class="permission"><div class="row"><b class="space">'+esc(t.title)+'</b><small>'+esc(t.status)+'</small></div><small>'+esc(datetime(t.time))+' · '+esc(t.mode)+' · '+esc(state.chats[t.id]?.name)+'</small><p>'+esc(t.reason||t.cmd)+'</p>'+(t.prepared?'<button data-j="report" data-n="'+i+'">Open report</button>':'')+(t.status==='Completed'||t.status==='Cancelled'?'':(t.cmd?'<button data-j="review" data-n="'+i+'">Review</button>':'')+'<button data-j="done" data-n="'+i+'">Mark complete</button><button data-j="later" data-n="'+i+'">+10 min</button><button data-j="cancel" data-n="'+i+'">Cancel</button>')+'</div>').join('')||'<p>No scheduled items yet.</p>'
 $('jobs').onclick=e=>{
 let k=e.target.dataset.j,t=jobs()[+e.target.dataset.n];if(!k||!t)return
 if(k==='report'){brief(t.prepared,null,t.pref);return}
 if(k==='review'){
 let c=state.chats[t.id];openChat(t.id)
 if(c.pending?.cmd===t.cmd){info('Review the scheduled preview and apply or cancel it.');return}
 if(c.pending||c.text){info('Finish the open draft before reviewing another command.');return}
 t.status='Needs review';draft(t.cmd);save();return
 }
 if(k==='later'){t.time=Math.max(t.time,Date.now())+600000;t.status='Scheduled';t.reason=''}
 else t.status=k==='done'?'Completed':'Cancelled'
 save();taskBadge();planner()
 }
}
function createJob(task){
 let b=book()
 dialog(task?'Schedule a task':'New reminder','<form id="plan"><label>Title<input id="subject" required maxlength="100" placeholder="'+(task?'Update sales ledger':'Review today’s revenue')+'"></label><label>When<select id="timing"><option>After a delay</option><option>Specific date and time</option></select></label><label id="delayLabel">Minutes<input id="delay" type="number" min="1" max="525600" value="10"></label><label id="dateLabel" hidden>Local date and time<input type="datetime-local" id="dateTime"></label>'+(task?'<label>Execution mode<select id="execution"><option>Manual</option><option>Review first</option><option>Automatic</option></select></label><label>Spreadsheet command<input id="jobcmd" maxlength="300" placeholder="Set D2 to 15"></label><small id="how"></small>':'')+'<p><small>Target · '+esc(b?.name||chat().name)+' · '+(remember?'Saved on this device':'This session only')+'</small></p><small id="err"></small><button class="dark">Continue</button></form>')
 $('timing').onchange=()=>{$('delayLabel').hidden=!!$('timing').selectedIndex;$('delay').disabled=$('delayLabel').hidden;$('dateLabel').hidden=!$('delayLabel').hidden}
 if(task){$('execution').onchange=()=>{$('how').textContent=['Remind me to do this myself.','Prepare a preview. I will approve the changes.','Apply the approved change to this local workbook only. No external file is overwritten.'][$('execution').selectedIndex];$('jobcmd').required=!!$('execution').selectedIndex};$('execution').onchange()}
 $('plan').onsubmit=e=>{
 e.preventDefault()
 let t={id:state.id,title:$('subject').value.trim(),mode:task?$('execution').value:'Reminder',time:$('timing').selectedIndex?new Date($('dateTime').value).getTime():Date.now()+Number($('delay').value)*60000,cmd:task?$('jobcmd').value.trim():'',status:'Scheduled',pos:chat().pos,revision:chat().versions.length}
 if(!t.title||!(t.time>Date.now()))return $('err').textContent='Enter a title and a future time.'
 let preview=''
 if(['Automatic','Review first'].includes(t.mode)){
 try{
 if(!b||chat().pending||chat().text)throw Error('Apply a workbook and clear any open draft first.')
 let next=run(t.cmd,b)
 if(t.mode==='Automatic'&&(/^(create|make|new)\s/i.test(t.cmd)||t.cmd.includes('নামে')||next.data.length<b.data.length))throw Error('Use Review first for workbook replacement.')
 preview=diff(b,next)
 }catch(err){$('err').textContent=err.message;return}
 }
 dialog('Confirm schedule','<p>'+esc(t.title)+'</p><small>'+esc(datetime(t.time))+' · '+esc(t.mode)+'</small><p>'+esc(t.cmd)+'</p>'+preview+((window.Notification?.permission==='default')?'<label><input id="useAlerts" type="checkbox" style="width:auto"> Enable browser notifications</label>':'')+'<button class="dark" id="confirmJob">Schedule</button>'+button('close','Cancel'))
 $('confirmJob').onclick=()=>{const permission=$('useAlerts')?.checked?enableAlerts():null;jobs().push(t);log('Scheduled '+t.mode,t.title+' · '+datetime(t.time)+' '+t.cmd);planner();const status=$('perm');permission?.then(msg=>status.textContent=msg)}
 }
}
function executeJob(t,c,ms){
 if(t.mode==='Manual'||t.mode==='Reminder'){t.status='Due';return}
 try{
 if(ms-t.time>60000)throw Error('Missed run. Review before applying.')
 if(!c||c.pending||c.pos!==t.pos||c.text||t.revision!==undefined&&c.versions.length!==t.revision)throw Error('The workbook or draft changed. Review first.')
 let b=c.versions[c.pos],next=run(t.cmd,b)
 if(t.mode==='Review first'){c.pending={b:next,cmd:t.cmd,job:jobsIndex(t)};t.status='Preview ready';return}
 let seen=new Set(b.data.map(r=>JSON.stringify(r)))
 for(let r of next.data.slice(b.data.length)){let id=JSON.stringify(r);if(seen.has(id))throw Error('Possible duplicate.');seen.add(id)}
 let before=c.pos;c.undoStack??=[];c.undoStack.push(before);c.redoStack=[];c.pos=c.versions.push(next)-1
 c.events.push({label:'Scheduled change',before,after:c.pos,text:t.cmd,at:ms,time:now(),date:new Date(ms).toLocaleDateString()})
 t.status='Completed'
 }catch(e){t.status='Needs review';t.reason=e.message}
}
function checkJobs(){
 if(!state||busy||rec)return
 let ms=Date.now(),due=jobs().filter(t=>t.status==='Scheduled'&&ms>=t.time)
 if(!due.length)return
 for(let t of due){
 let c=state.chats[t.id]
 if(t.report)prepareScheduled(t,c,ms);else if($('modal').open&&!$('jobs')&&['Automatic','Review first'].includes(t.mode)){t.status='Needs review';t.reason='Another action is open.'}else executeJob(t,c,ms)
 if(c)c.events.push({label:t.status,text:t.title,at:ms,time:now(),date:new Date(ms).toLocaleDateString()})
 try{if(Notification.permission==='granted')new Notification('Sheet AI · '+t.status,{body:'Open Reminders & tasks to view details.'})}catch{}
 }
 draw();taskBadge()
 if($('jobs'))planner()
 $('alertTask').textContent=due.length===1?due[0].title+' · '+due[0].status:'Review '+due.length+' scheduled items'
 $('alertTask').hidden=false
}
if(typeof module!=='undefined')module.exports={executeJob}
else{setInterval(checkJobs,2000);window.addEventListener('focus',checkJobs);setInterval(()=>{if(state)taskBadge()},4000)}
