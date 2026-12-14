const reflections=[
 ['Give a borrower in hardship more time.','ঋণগ্রহীতা সংকটে থাকলে তাঁকে সময় দিন।','2/280'],
 ['Be kind when buying, selling and collecting payment.','কেনাবেচা ও পাওনা আদায়ে নম্র হোন।','2076'],
 ['Give others the full measure you expect for yourself.','নিজের জন্য যেমন পূর্ণ মাপ চান, অন্যকেও তেমন দিন।','83/1-3'],
 ['There is dignity in earning through your own work.','নিজের পরিশ্রমের উপার্জনে মর্যাদা আছে।','2072'],
 ['Spend with moderation, avoiding waste and stinginess.','অপচয় ও কৃপণতা এড়িয়ে পরিমিত ব্যয় করুন।','25/67'],
 ['Borrow with the sincere intention of repayment.','ফেরত দেওয়ার আন্তরিক নিয়ত নিয়ে ঋণ নিন।','2387'],
 ['Weigh fairly and give everyone their due.','ন্যায্যভাবে ওজন করুন, কাউকে কম দেবেন না।','55/9'],
 ['Pay workers for the work they complete.','কাজ শেষ হলে শ্রমিকের প্রাপ্য মজুরি দিন।','2270'],
 ['Honour your agreements.','চুক্তির শর্তগুলো পূরণ করুন।','5/1'],
 ['If you can afford to repay a debt, do not delay.','সামর্থ্য থাকলে ঋণ পরিশোধে দেরি করবেন না।','2400']
]
let remember=false,asked=false,paused=false,slide=0,timer,spaceRequest=''
function readSafe(k){try{return localStorage.getItem(k)}catch{return null}}
function isBn(){return (state.language||'auto')==='auto'?(state.detected||state.lang)==='bn-BD':state.language==='bn-BD'}
function detectLanguage(s){
 const bn=(s.match(/[\u0980-\u09ff]/g)||[]).length,en=(s.match(/[a-z]/gi)||[]).length
 if(!bn&&!en)return
 state.detected=bn>=2||bn>en?'bn-BD':'en-US'
}
function welcomeScreen(empty){
 clearInterval(timer)
 if(!empty){$('hello').replaceChildren();return}
 slide=0
 $('hello').innerHTML='<div id="greeting"></div>'+(state.quotes?'<div class="rot" id="rot"></div>':'')
 showSlide()
 if(state.quotes)timer=setInterval(()=>{
 if(paused||document.hidden||$('modal').open||$('msg').value||rec||busy||$('greeting')?.matches(':hover, :focus-within'))return
 slide=slide>=6+reflections.length?1:slide+1;showSlide()
 },6000)
}
function showSlide(){
 const h=new Date().getHours(),period=h<12?'morning':h<18?'afternoon':'evening'
 const thought=h<12?'Start with one small task.':h<18?'Take a moment to check your progress.':'Finish the day with a clear record.'
 const list=[['Good '+period+(state.name?', '+state.name:''),'How can I help with your spreadsheet?'],quotes[0],[thought,h<12?'A single row is enough to get started.':h<18?'Review one total before moving to the next.':'Check today’s totals and save a copy.'],quotes[1],['Even in hardship, there is ease.','Quran 94:5','https://quran.com/94/5'],['You can take it one step at a time.','Preview your changes. Undo is here if you need it.'],quotes[2]]
 const bangla=[
 [h<5?'শুভরাত্রি':h<12?'শুভ সকাল':h<15?'শুভ দুপুর':h<18?'শুভ বিকেল':h<21?'শুভ সন্ধ্যা':'শুভরাত্রি','স্প্রেডশিটের কাজে কীভাবে সাহায্য করতে পারি?'],
 ['মাপ দেওয়ার সময় পূর্ণ মাপ দাও এবং সঠিক দাঁড়িপাল্লায় ওজন করো।','সূরা আল-ইসরা ১৭:৩৫',quotes[0][2]],
 [h<12?'ছোট একটা কাজ দিয়ে শুরু করো।':h<18?'একটু থেমে হিসাবটা মিলিয়ে নাও।':'দিনের শেষে হিসাবটা গুছিয়ে রাখো।',h<12?'আজকের প্রথম এন্ট্রিটা দিয়েই শুরু করা যায়।':h<18?'একবারে একটা হিসাব দেখলেই সহজ হবে।':'মোট অঙ্ক মিলিয়ে একটি কপি রেখে দাও।'],
 ['তোমরা পরস্পরের সম্মতিতে ব্যবসা করো।','সূরা আন-নিসা ৪:২৯',quotes[1][2]],
 ['নিশ্চয়ই কষ্টের সঙ্গেই আছে স্বস্তি।','সূরা আশ-শারহ ৯৪:৫','https://quran.com/94/5'],
 ['ধাপে ধাপে এগিয়ে চলো।','পরিবর্তন আগে দেখে নাও। ভুল হলে আগের অবস্থায় ফেরা যায়।'],
 ['কেনাবেচায় সত্য বললে এবং সবকিছু স্পষ্ট করে জানালে লেনদেনে বরকত হয়।','সহিহ বুখারি ২০৭৯',quotes[2][2]]]
 for(let [en,bd,n] of reflections){
 const q=n.includes('/'),link=q?'https://quran.com/'+n:'https://sunnah.com/bukhari:'+n
 list.push([en,(q?'Quran ':'Sahih al-Bukhari ')+n.replace('/',':'),link])
 bangla.push([bd,(q?'কোরআন ':'সহিহ বুখারি ')+n.replace('/',':'),link])
 }
 const bn=isBn()
 let [title,subtitle,url]=(bn?bangla:list)[slide]
 if(bn&&!slide&&state.name)title+=', '+state.name
 $('msg').placeholder=bn?'নির্দেশ লিখুন অথবা ডেটা পেস্ট করুন…':'Ask Sheet AI or paste your data…'
 $('greeting').lang=bn?'bn':'en'
 $('greeting').innerHTML='<div class="fade"><h1 class="'+(slide?'ref':'')+'">'+esc(title)+'</h1>'+(url?'<a target="_blank" rel="noopener" href="'+url+'">'+esc(subtitle)+(bn?' · ভাবার্থ':' · reflection')+'</a>':'<p>'+esc(subtitle)+'</p>')+'</div>'
 if($('rot'))$('rot').innerHTML=list.slice(0,7).map((_,i)=>'<span class="'+(i===slide%7?'active':'')+'"></span>').join('')+button('pause',paused?(bn?'চালু':'Play'):(bn?'থামান':'Pause'))+button('next',bn?'পরবর্তী →':'Next →')
}
function askStorage(){dialog('Save on this device?','<p>Keep chats, workbook versions, drafts and preferences in this browser so you can continue later. Use a trusted device.</p>'+button('enable','Allow local saving','','dark')+button('temp','Only this session'))}
function access(){
 const label=(en,bn)=>isBn()?bn:en
 dialog(label('Permissions & storage','অনুমতি ও স্টোরেজ'),'<div class="prefs"><small>'+label('Permissions are requested when you use a feature.','কোনো কাজের জন্য অনুমতি লাগলে তখনই চাওয়া হবে।')+'</small>'+
 button('voiceAsk',label('Start dictation','মাইক চালু করুন')+'<span>›</span>')+button('micHelp',label('Microphone help','মাইকের অনুমতি')+'<span>›</span>')+
 button('schedule',label('Reminders & alerts','রিমাইন্ডার ও নোটিফিকেশন')+'<span>›</span>')+
 button(remember?'stopSaving':'saveAsk',label('Save on this device','এই ডিভাইসে সেভ')+'<span>'+(remember?label('On','চালু'):label('Off','বন্ধ'))+'</span>')+
 '<details><summary>'+label('Backups & device storage','ব্যাকআপ ও স্টোরেজ')+'</summary><small id="spaceReport"></small>'+
 (remember&&navigator.storage?.persist?button('persist','Request persistent storage'):'')+
 (location.hostname.endsWith('.chatgpt.site')?button('backup','Back up to cloud')+button('retrieve','Restore cloud backup')+button('erase','Delete cloud backup'):'')+button('localcopy','Download backup')+button('readcopy','Open backup')+'</details></div>')
 $('spaceReport').textContent=spaceRequest||(new Blob([JSON.stringify(state)]).size/1024).toFixed(1)+' KB in this workspace'
 if(spaceRequest)$('spaceReport').parentElement.open=true
}
function setRemember(v){
 if(!v&&identity){forgetSync();pauseSync()}
 remember=v;try{localStorage.setItem(key+'.access',v?'yes':'no')}catch{remember=false}
 closeDlg();save()
 if(v&&!remember)info('Local storage is blocked. Download a copy before closing.')
}
async function handleAccess(a,id){
 switch(a){
 case 'pause':paused=!paused;$('rot').querySelector('button').textContent=paused?(isBn()?'চালু':'Play'):(isBn()?'থামান':'Pause');break
 case 'next':slide=slide>=6+reflections.length?1:slide+1;showSlide();break
 case 'language':dialog('Greeting language · শুভেচ্ছার ভাষা',button('autoLang','Auto · Follow my chat')+button('bnLang','বাংলা')+button('enLang','English'));break
 case 'autoLang':case 'bnLang':case 'enLang':state.language=a==='bnLang'?'bn-BD':a==='enLang'?'en-US':'auto';closeDlg();draw();break
 case 'access':access();break
 case 'saveAsk':askStorage();break
 case 'enable':setRemember(true);break
 case 'temp':setRemember(false);break
 case 'stopSaving':if(confirm('Pause sync and stop saving new edits? The last saved copy remains on this device.'))setRemember(false);break
 case 'persist':{let ok=await navigator.storage.persist();spaceRequest=ok?'Persistent storage granted. Browser limits still apply.':'Browser did not grant persistence. Download a backup.';access();break}
 case 'autoSpeech':mixedPrompt();break
 case 'backup':case 'retrieve':case 'erase':case 'localcopy':case 'readcopy':await backupAction(a);break
 default:return false
 }
 return true
}
function snapshot(){return JSON.stringify({schema:1,created:Date.now(),workspace:{...state,jobs:[]}})}
function verifySnapshot(raw){
 let {schema,workspace:w,created}=JSON.parse(raw),valid=n=>Number.isSafeInteger(n)&&n>=0
 if(schema!==1||!valid(created)||!valid(w.id)||!Array.isArray(w.chats)||!w.chats[w.id])throw Error('Invalid workspace')
 for(let c of w.chats){
 if(!Array.isArray(c.links)||!Array.isArray(c.events)||!Array.isArray(c.versions)||typeof c.name!=='string'||!c.links.every(i=>valid(i)&&i<w.chats.length)||!(c.pos===-1||valid(c.pos)&&c.pos<c.versions.length))throw Error('Invalid chat')
 for(let v of [...c.versions,...(c.pending?[c.pending.b]:[])]){if(typeof v.name!=='string'||!v.data.every(r=>Array.isArray(r)&&r.every(t=>typeof t==='string')))throw Error('Invalid sheet');check(v)}
 for(let e of c.events)if(![e.after,e.before].every(i=>i===undefined||i===-1||valid(i)&&i<c.versions.length))throw Error('Invalid version')
 for(let arr of [c.undoStack||[],c.redoStack||[]])if(!arr.every(i=>valid(i)&&i<c.versions.length))throw Error('Invalid history')
 }
 return {w,created}
}
function reviewBackup(raw){
 let {w,created}=verifySnapshot(raw)
 dialog('Restore workspace?', '<p>'+w.chats.length+' chats · '+esc(new Date(created).toLocaleString())+'</p><p>Replace this workspace including drafts and preferences. Local scheduled tasks will be cleared. Download the current version first if you need it.</p><button class="dark" id="acceptBackup">Replace workspace</button>'+button('close','Cancel'))
 $('acceptBackup').onclick=()=>{disconnectSpeech();resetAI();state=w;state.jobs=[];$('lang').value=state.lang;closeDlg();draw();info('Workspace restored.')}
}
async function backupAction(a){
 try{
 if(a==='localcopy'){
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([snapshot()],{type:'application/json'}));link.download='SheetAI-'+Date.now()+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);return
 }
 if(a==='readcopy'){
 let input=document.createElement('input');input.type='file';input.accept='.json'
 input.onchange=async()=>{try{if(input.files[0].size>8000000)throw Error();reviewBackup(await input.files[0].text())}catch{dialog('Cannot restore','Choose a Sheet AI JSON backup under 8 MB.')}}
 input.click();return
 }
 if(a==='backup'&&!confirm('Upload this workspace, including all chats, drafts, preferences and spreadsheet values, to your private Site account? This replaces your previous cloud backup. Audio and original files are excluded.'))return
 if(a==='erase'&&!confirm('Permanently delete this account’s cloud backup? Local data will stay intact.'))return
 let res=await fetch('/api/workspace',{method:a==='retrieve'?'GET':a==='erase'?'DELETE':'PUT',headers:{'X-Account':identity?.content||'','X-Sheet-Action':'workspace','Content-Type':'application/json'},body:a==='backup'?snapshot():undefined,cache:'no-store'})
 if(!res.ok)throw Error(res.status===404?'No backup found.':res.status===413?'Backup exceeds 8 MB.':'Sign in to the hosted site and retry.')
 if(a==='retrieve')reviewBackup(await res.text())
 else{let data=await res.json();if(!data.ok)throw Error();dialog(a==='backup'?'Backup saved':'Cloud backup deleted',button('close','Done'))}
 }catch(e){dialog('Cloud unavailable','<p>'+esc(e.message)+'</p>'+button('localcopy','Download local backup'))}
}
