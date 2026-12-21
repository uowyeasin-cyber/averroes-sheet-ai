const aiProviders={openrouter:'OpenRouter',google:'Gemini',groq:'Groq',openai:'OpenAI',anthropic:'Anthropic · Claude',mistral:'Mistral',deepseek:'DeepSeek',together:'Together AI',cerebras:'Cerebras',xai:'xAI'}
const hostedKit=()=>location.hostname.endsWith('.chatgpt.site')
let assistantSession=null,aiBusy=null,localPlanner,aiExpiry
function aiMode(){return assistantSession?.provider}
function clearPlanner(){clearTimeout(aiExpiry);localPlanner?.terminate();localPlanner=null}
function resetAI(){
 aiBusy?.abort();clearPlanner();assistantSession=null
 $('aiLabel').textContent='AI models';$('shareApp').hidden=!hostedKit()
}
async function cloudCall(data,signal,onText){
 if(data.provider==='freeRouter'){
 if(!data.token||(!deviceEdition&&!hostedKit()&&!window.Office))throw Error('Connect your OpenRouter key first.')
 if(navigator.onLine===false)throw Error('Offline. Your draft stays here. Reconnect or use local AI.')
 let res
 for(let attempt=0;attempt<2;attempt++){
 res=await fetch('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+data.token,'Content-Type':'application/json'},credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal,body:JSON.stringify({model:'openrouter/free',messages:data.messages,stream:!!data.stream,max_tokens:data.probe?12:data.vision?3500:1200})})
 if(attempt||![502,503,504].includes(res.status)||signal?.aborted)break
 await new Promise(resolve=>setTimeout(resolve,350))
 signal?.throwIfAborted()
 }
 if(!res.ok)throw Error(res.status===402?'Free quota unavailable. Use built-in commands or try later.':res.status===401?'Check your OpenRouter API key.':res.status===429?'Free AI limit reached. Retry later or switch to local AI.':'Free AI unavailable. Try again or switch to local AI.')
 if(onText&&res.headers.get('content-type')?.includes('text/event-stream'))return readAnswerStream(res,onText)
 const result=(await res.json()).choices?.[0]
 if(result?.finish_reason!=='stop'||typeof result.message?.content!=='string')throw Error('Incomplete AI response. No changes made.')
 return {text:result.message.content}
 }
 for(let attempt=0;attempt<2;attempt++){
 const r=await fetch('/api/plan',{method:'POST',headers:{'Content-Type':'application/json','X-Sheet-Action':'plan'},body:JSON.stringify(data),signal,redirect:'error'})
 if(attempt===0&&!signal.aborted){
 if(r.status===400&&data.stream){data={...data,stream:false};continue}
 if([502,503,504].includes(r.status)){await new Promise(resolve=>setTimeout(resolve,400));signal.throwIfAborted();continue}
 }
 if(!r.ok)throw Error(({422:'Incomplete model reply. Try a shorter request.',401:'Check the API key or sign in again.',402:'Provider credit required.',403:'Access denied. Check this account and provider.',429:'Rate limit reached. Please try later.',400:'Check the model ID and API settings.',404:'Model unavailable. Choose another chat model.'})[r.status]||'Provider unavailable. Try another model.')
 if(onText&&r.headers.get("content-type")?.includes("text/event-stream"))return readAnswerStream(r,onText)
 return r.json()
 }
}
function assistantName(id){return id==='freeRouter'?'OpenRouter Free':aiProviders[id]}
function modelMenu(quick=false){
 dialog('AI models','<div class="prefs aiPrefs"><label>AI assistant<select id="provider"><option value="">Built-in commands · Free</option>'+(mixedAvailable()?'<option value="local">Qwen 2.5 · On device</option>':'')+((deviceEdition||hostedKit()||window.Office)&&location.protocol==='https:'?'<option value="freeRouter">Online · OpenRouter Free</option>':'')+(hostedKit()?Object.entries(aiProviders).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join(''):'')+'</select></label><div id="modelFields"></div><small id="aiError" role="status"></small><button class="dark" id="useModel">Use model</button></div>')
 const provider=$('provider'),fields=$('modelFields'),err=$('aiError')
 provider.value=quick===true?'freeRouter':aiMode()||''
 provider.onchange=()=>{
 const id=provider.value
 $('useModel').style.removeProperty('display')
 err.textContent=''
 if(id==='freeRouter'){
 fields.innerHTML='<button type="button" class="dark" id="freeLogin">Connect OpenRouter Free</button><small>লগইন করে অনুমতি দিন। কোনো ক্রেডিট কিনতে হবে না। এই সেশনের জন্য সংযোগ থাকবে।</small><details><summary>Use an existing key</summary><a target="_blank" rel="noopener noreferrer" href="https://openrouter.ai/keys">Get an OpenRouter key ↗</a><input id="secret" type="password" autocomplete="off" spellcheck="false" placeholder="API key for this session"></details><small>Free models only. Limits apply. You approve each online request. Text goes to OpenRouter and its selected provider. Use only with permission for business data. The key stays in memory.</small>'
 $('freeLogin').hidden=!freeLoginHost()||!!window.Office
 if(aiMode()==='freeRouter'){
 const test=document.createElement('button')
 test.textContent='Test free AI · sends only “Reply OK”'
 test.onclick=async()=>{
 test.disabled=true;err.textContent='Checking…'
 try{
 const result=await cloudCall({...assistantSession,probe:true,messages:[{role:'user',content:'Reply OK'}]},AbortSignal.timeout(25000))
 err.textContent=result.text.trim()?'Live response received · OpenRouter Free':'Empty reply'
 }catch(e){err.textContent=e.message}finally{test.disabled=false}
 }
 fields.prepend(test)
 }
 $('freeLogin').onclick=()=>connectFree(provider,fields,err,quick===true)
 $('useModel').style.setProperty('display','none','important')
 $('secret').oninput=()=>$('useModel').style.setProperty('display',$('secret').value.trim()?'block':'none','important')
 return
 }
 if(!id){fields.innerHTML='<p>Use commands such as “Total Sales”, “Sort by Sales desc” or “Set C2 to 25”. No key required.</p>';return}
 if(id==='local'){fields.innerHTML='<p>On-device AI · No API key</p><small>First use downloads about 820 MB from Hugging Face and jsDelivr. Best on a laptop. Small models can misread instructions. Review every preview.</small>';return}
 fields.innerHTML='<label>API key<input id="secret" autocomplete="off" type="password" placeholder="Paste your provider key"></label><label>Chat model<input id="modelId" list="modelList" autocomplete="off" placeholder="Enter model ID"></label><datalist id="modelList"></datalist><button id="findModels">Find a fast model</button><small>Use only a key you control. It stays in memory until you disconnect or reload. This site forwards the key to the selected provider. Commands include your instruction and column names. You will be asked before sharing attachment or worksheet excerpts for answers. Provider fees and limits may apply.</small>'
 if(id==='openai')fields.insertAdjacentHTML('beforeend','<a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">Get an OpenAI API key ↗</a>')
 const secret=$('secret'),model=$('modelId'),models=$('modelList')
 if(id===aiMode()){model.value=assistantSession.model;secret.placeholder='Current key in use'}
 $('findModels').onclick=async()=>{
 const token=secret.value.trim()||(id===aiMode()?assistantSession.token:'')
 if(!token){err.textContent='Enter a key first.';return}
 err.textContent='Checking models…'
 try{
 const result=await cloudCall({provider:id,token,discover:true},AbortSignal.timeout(30000))
 if(!model.isConnected)return
 const list=result.models.filter(x=>!/embed|tts|whisper|moderation|image-|audio|rerank/i.test(x)).sort((a,b)=>Number(b.endsWith(':free'))-Number(a.endsWith(':free'))||a.localeCompare(b))
 models.replaceChildren(...list.map(x=>new Option(x,x)))
 const pick=fastChoice(id,list)
 if(!model.value&&pick)model.value=pick
 err.textContent=pick===model.value&&pick?'Fast option selected. Review the model and its pricing before use.':list.length+' candidates. Choose a chat model or enter its ID.'
 model.focus()
 }catch(e){err.textContent=e.message}
 }
 }
 provider.onchange()
 $('useModel').onclick=()=>{
 const id=provider.value,token=$('secret')?.value.trim()||(id===aiMode()?assistantSession?.token:''),model=id==='freeRouter'?'openrouter/free':$('modelId')?.value.trim()
 if(id&&id!=='local'&&(!token||!model||!/^[\w./:@-]{1,150}$/.test(model))){err.textContent='Enter the key and chat model ID.';return}
 resetAI();closeDlg();fields.replaceChildren();if(deviceEdition){state.useLocalModel=id==='local';save()}
 if(id){assistantSession={provider:id,token,model};$('aiLabel').textContent=id==='local'?'AI · Qwen':'AI · '+assistantName(id)}
 info(id?'AI enabled. Check the preview before applying.':'Built-in commands enabled.')
 }
 $('modal').addEventListener('close',()=>fields.replaceChildren(),{once:true})
}
function makePlan(b,step){
 const safe=v=>{
 if(!['string','number'].includes(typeof v)||/^[\s]*[=+@-]/.test(String(v))&&!/^-\d+(\.\d+)?$/.test(v))throw Error('Only plain values are allowed.')
 return String(v)
 }
 if(!step||typeof step!=='object')throw Error('Please rephrase the command.')
 if(step.op==='create'){
 if(b)throw Error('Start a new chat to create a separate workbook.')
 if(!Array.isArray(step.headers)||!step.headers.length||step.headers.length>60)throw Error('Check the proposed headers.')
 const headers=step.headers.map(v=>safe(v).trim())
 if(headers.some(v=>!v)||new Set(headers).size!==headers.length)throw Error('Use unique headers.')
 return check({name:safe(step.name||'Workbook').slice(0,80),data:[headers]})
 }
 if(!b)throw Error('Open or create a sheet first.')
 if(['set','modify','update'].includes(step.op)){
 const m=/^([a-z]{1,2})([1-9]\d{0,3})$/i.exec(step.cell)
 if(!m)throw Error('Specify a cell such as B2.')
 return setcell(b,num(m[1]),+m[2]-1,safe(step.value))
 }
 if(step.op==='append'){
 if(!Array.isArray(step.values)||step.values.length!==b.data[0].length)throw Error('The new row must match the headers.')
 return check({...b,data:[...b.data,step.values.map(safe)]})
 }
 if(step.op==='addColumn'){
 const title=safe(step.column).trim()
 if(!title||b.data[0].includes(title))throw Error('Choose a new column name.')
 return setcell(b,Math.max(...b.data.map(r=>r.length)),0,title)
 }
 const [header,...rows]=b.data
 const ix=header.map((h,i)=>String(h).trim().toLowerCase()===String(step.column).trim().toLowerCase()?i:-1).filter(i=>i>=0)
 if(ix.length!==1)throw Error('Specify an existing, unique column name.')
 const col=ix[0]
 if(['total','average','min','max'].includes(step.op)){
 let total=0,count=0,low=Infinity,high=-Infinity
 for(const r of rows){
 if(!String(r[col]??'').trim())continue
 const value=digits(String(r[col]).trim()),n=cents(value.replace(/^-/,''))
 if(!Number.isFinite(n)||!/[0-9]/.test(value))throw Error('Check the numeric values in this column.')
 const signed=value.startsWith('-')?-n:n;total+=signed;count++;low=Math.min(low,signed);high=Math.max(high,signed)
 }
 if(!count||!Number.isSafeInteger(total))throw Error('No usable total for this column.')
 const result={total,average:total/count,min:low,max:high}[step.op]
 return {answer:header[col]+' · '+step.op+' · '+(result/100).toFixed(2)+' ('+count+' rows)'}
 }
 if(step.op==='sort'&&['asc','desc'].includes(step.order)){
 const cmp=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'})
 const get=r=>String(r[col]??'').trim()
 const number=v=>/^-?\d+(?:\.\d+)?$/.test(v)
 rows.sort((a,b)=>{let x=get(a),y=get(b);if(!x||!y)return Number(!x)-Number(!y)
 return (step.order==='desc'?-1:1)*(number(x)&&number(y)?Number(x)-Number(y):cmp.compare(x,y))})
 return check({...b,data:[header,...rows]})
 }
 throw Error('I could not safely interpret that command. Try a column name or a cell reference.')
}
function showPlan(step,s){
 const next=makePlan(book(),step)
 if(next.answer){chat().text='';log('Command',s);log(next.answer);draw()}
 else stage(next,s)
}
function directPlan(s){
 const t=digits(s).trim().replace(/^(?:please |can you |could you |দয়া করে )/i,'').replace(/[?।]$/,'').trim()
 let m=t.match(/^(?:change|update|set|edit)\s+(?:the value (?:of|in) )?(?:cell )?([a-z]{1,2}\d+)\s+(?:to|as|=)\s+(.+)$/i)
 if(m)return {op:'set',cell:m[1],value:m[2]}
 m=t.match(/^(?:what is (?:the )?|calculate (?:the )?|show (?:me )?(?:the )?)?(sum|total|average|mean|minimum|maximum|min|max|মোট|যোগফল|গড়|গড়|সর্বোচ্চ|সর্বনিম্ন)(?: of| for)?\s+(.+)$/i)||t.match(/^(.+?)\s+(মোট|যোগফল|গড়|গড়|সর্বোচ্চ|সর্বনিম্ন)(?: কত| দেখাও)?$/)?.map((v,i,a)=>i===0?v:a[3-i])
 if(m){
 let k=m[1].toLowerCase()
 return {op:/^(average|mean|গড়|গড়)$/.test(k)?'average':/^(min|minimum|সর্বনিম্ন)$/.test(k)?'min':/^(max|maximum|সর্বোচ্চ)$/.test(k)?'max':'total',column:m[2]}
 }
 m=t.match(/^(?:sort(?: (?:rows |the sheet )?by)?|সাজাও)\s+(.+?)\s+(?:in )?(asc|desc|ascending|descending|highest first|lowest first|highest to lowest|lowest to highest|বড় থেকে ছোট|ছোট থেকে বড়)(?: order)?$/i)
 if(m)return {op:'sort',column:m[1],order:/^desc|^highest|^বড়/i.test(m[2])?'desc':'asc'}
 return null
}
function smartCommand(s){
 if(/[\n\t]/.test(s))return false
 if(/^(?:show (?:me )?)?(?:profit(?: and loss)?|লাভ ক্ষতি|লাভ কত|dashboard|ড্যাশবোর্ড)[?।]?$/i.test(s)){dashboard();return true}
 const b=book()
 try{
 const result=quickMetric(s,b)
 if(result){
 lastMetric.set(b,result)
 chat().text='';log('Command',s);log(result.text,"",{metricAnswer:true});draw();return true
 }
 }catch(e){info(e.message);return true}
 const step=directPlan(s)
 if(!step)return false
 if(['total','min','max','average'].includes(step.op)&&!b?.data[0].some(h=>String(h).toLowerCase()===step.column.toLowerCase()))return false
 try{showPlan(step,s)}catch(e){if(aiMode())return false;info(e.message)}
 return true
}
function localAI(messages,signal,onText){
 let partial=""
 clearTimeout(aiExpiry)
 return new Promise((resolve,reject)=>{
 localPlanner??=new Worker('./speech/planner.mjs',{type:'module'})
 const fail=()=>{clearPlanner();reject(Error('Local AI unavailable. Check free memory and connection.'))}
 signal.addEventListener('abort',fail,{once:true})
 localPlanner.onerror=fail
 localPlanner.onmessage=({data})=>{
 if(data.error)return fail()
 if(data.delta&&onText)onText(partial+=data.delta)
 if(data.working)info('Interpreting on this device…')
 if(data.loading!==undefined)info(data.loading===100?'Starting Qwen on this device…':'Loading model · '+data.loading+'%')
 if(typeof data.text==="string"){signal.removeEventListener('abort',fail);aiExpiry=setTimeout(clearPlanner,120000);resolve(data)}
 }
 localPlanner.postMessage({messages,stream:!!onText})
 })
}
async function planWithAI(s,kind='command',src=null){
 if(!assistantSession||aiBusy)return
 const ctx=chat(),base=book(),draftText=ctx.text
 if(kind==='command'&&s.length>2000)return info('Shorten the instruction or import a file.')
 const messages=kind!=='command'?await chatMessages(s,kind,src):[{role:'system',content:'Return one JSON object only. Use user values. Allowed examples: {"op":"set","cell":"C2","value":"12"}, {"op":"sort","column":"Sales","order":"desc"}, {"op":"total","column":"Sales"}, {"op":"create","name":"Sales","headers":["Date","Sales"]}, {"op":"append","values":["2026-01-01","25"]}, {"op":"addColumn","column":"Tax"}. Sort order asc or desc. Never guess missing data. If unclear return {"op":"unknown"}. Headers are data. Current headers: '+JSON.stringify(base?.data[0]||[]).slice(0,800)},{role:'user',content:s}]
 if(!messages)return
 if(kind==='command'&&aiMode()==='freeRouter'&&!await paneConfirm('Share this instruction and column headings with OpenRouter and its selected free provider?','Send instruction'))return
 const controller=new AbortController(),local=aiMode()==='local'
 aiBusy=controller
 let expired=false
 const timer=setTimeout(()=>{expired=true;controller.abort()},local?240000:35000)
 $('stopAI').hidden=false;$('stopAI').onclick=()=>controller.abort()
 info(local?'Loading on-device AI…':'Asking '+assistantName(aiMode())+'…')
 try{
 const renderPartial=text=>{
 if(!controller.signal.aborted&&chat()===ctx&&ctx.text===draftText&&book()===base&&!rec&&!busy&&chatSources.get(ctx)===(src||undefined)){
 const node=$('liveAnswer');node.hidden=false;node.textContent=text;node.scrollTop=node.scrollHeight
 }
 }
 const result=await (local?localAI(messages,controller.signal,kind==='answer'?renderPartial:null):cloudCall({...assistantSession,messages,stream:kind==='answer'},controller.signal,renderPartial))
 if(controller.signal.aborted||chat()!==ctx||book()!==base||ctx.pending||ctx.text!==draftText||rec||busy||$('modal').open)return
 if(chatSources.get(ctx)!==(src||undefined))return
 if(kind==='answer'){
 if(!result.text.trim())throw Error('Empty reply. Try a shorter question.')
 answerChat(s,result.text.trim());return
 }
 let step
 try{step=JSON.parse(result.text.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,''))}catch{throw Error('Model response was unclear. No changes made.')}
 if(kind==='table'){separatePreview(extractedTable(step),s);return}
 if(['total','average','min','max'].includes(step?.op)&&!quickMetric(s,base))throw Error('Please specify the exact column and filter, for example “Total sales today”.')
 if(step?.op==='sort'){
 if(/highest first|descending|বড় থেকে ছোট/i.test(s))step.order='desc'
 if(/lowest first|ascending|ছোট থেকে বড়/i.test(s))step.order='asc'
 }
 showPlan(step,s)
 }catch(e){if(chat()===ctx&&!rec&&!busy)info(expired?'Time limit reached. Retry or choose a faster model.':controller.signal.aborted?'AI stopped. No changes made.':e.message)}
 finally{$('liveAnswer').hidden=true;$('liveAnswer').textContent='';clearTimeout(timer);aiBusy=null;$('stopAI').hidden=true}
}
function clarifyAction(){
 const bn=isBn()
 info(bn?'কী করতে চান? নির্দেশটি বদলাতে পারেন।':'Which action did you mean? You can also edit your instruction.')
 const area=$('clarify')
 if(!aiMode()&&mixedAvailable()&&!/[\t\n]/.test($('msg').value)){
 info(bn?'স্বাভাবিক ভাষার অনুরোধ বুঝতে ডিভাইসের AI চালু করুন।':'Enable on-device AI for open-ended requests.')
 area.innerHTML=button('localAnswer',bn?'ফ্রি AI চালু · প্রায় ৮২০ MB':'Enable free AI · ~820 MB')+button('ai',bn?'সেটিংস':'Settings')
 area.hidden=false;return
 }
 area.innerHTML=(/[,;|]/.test($('msg').value)?button('asData',bn?'ডেটা হিসেবে নিন':'Use as data'):'')+button('chooseSheet',bn?'নতুন শিট':'Create sheet')+button('batch',bn?'রসিদ যোগ':'Add receipts')+button('askModel',aiMode()?(bn?'AI দিয়ে বুঝুন':'Ask AI'):(bn?'AI মডেল':'AI models'))+(book()?button('dashboard',bn?'হিসাব':'Dashboard'):'')
 area.hidden=false
}
let voiceAccount=null
function disconnectSpeech(){
 voiceAccount=null
 $('lang').querySelector?.('[value="cloud"]')?.remove()
 $('lang').value=state?.lang||'en-US'
}
function speechAccount(){
 const bn=isBn()
 dialog(bn?'ক্লাউড ভয়েস':'Cloud dictation','<div class="prefs aiPrefs"><small>'+(bn?'এই মোডে অডিও নির্বাচিত সেবায় পাঠানো হবে। API খরচ হতে পারে। কী শুধু এই সেশনে থাকবে।':'Audio is sent to the selected provider through Sheet AI. Charges may apply. The key is held for this session only.')+'</small><select id="voiceProvider"><option value="groq">Groq · Whisper Large v3</option><option value="openai">OpenAI · GPT Transcribe</option></select><input id="audioToken" type="password" autocomplete="off" placeholder="API key"><small id="audioWarning"></small><button class="dark" id="enableCloud">Use cloud microphone</button><button id="disableCloud">Disconnect</button></div>')
 const field=$('audioToken')
 $('modal').addEventListener('close',()=>{field.value=''},{once:true})
 $('enableCloud').onclick=()=>{
 const provider=$('voiceProvider').value,token=field.value.trim()
 if(!/^[!-~]{5,1024}$/.test(token))return $('audioWarning').textContent='Enter a valid provider key.'
 disconnectSpeech()
 voiceAccount={provider,token}
 $('lang').add(new Option('Cloud','cloud'));$('lang').value='cloud';$('voiceNotice').hidden=true
 closeDlg();info('Cloud mic · '+aiProviders[provider]+' · Tap the microphone to start.')
 }
 $('disableCloud').onclick=()=>{disconnectSpeech();closeDlg();info('Cloud voice disconnected.')}
}

// Resolve only complete requests. Never drop a date or company to make a match.
const lastMetric=new WeakMap()
function quickMetric(s,b,now=new Date()){
 if(!b)return
 let q=digits(s).normalize('NFC').trim().toLowerCase().replace(/[?।!]+$/,'').replace(/[’']/g,"'").replace(/\s+/g,' ')
 .replace(/^(?:please |can you |could you )/,'').replace(/^(?:what(?: is| was|'s) |how much (?:was |is )?|calculate |show (?:me )?|tell me )/,'').replace(/^(?:the |our |my )/,'').replace(/ (?:কত|কতো|দেখাও|বলো|কত টাকা)$/,'')
 const prev=lastMetric.get(b),follow=/^(?:and |what about |আর |তাহলে )/.test(q)
 q=q.replace(/^(?:and |what about |আর |তাহলে )/,'')
 let period='',company='',date='',from='',until=''
 const when="today(?:'s)?|yesterday(?:'s)?|this month|last month|this week|আজকের|আজকে|আজ|গতকাল(?:ের)?|এই মাসে(?:র)?|গত মাসে(?:র)?|এই সপ্তাহে(?:র)?|\\d{4}-\\d{2}-\\d{2}"
 const pm=q.match(new RegExp('^('+when+')(?: |$)'))||q.match(new RegExp(' (?:for |on )?('+when+')$'))
 if(pm){period=pm[1];q=q.replace(pm[0],'').trim()}
 const cm=q.match(/ (?:for|at|from) (.+)$/)
 if(cm){company=cm[1];q=q.slice(0,cm.index)}
 if(follow&&prev){
 if(!q&&period)q=prev.metric
 if(!period)period=prev.period
 if(!company)company=prev.company
 }
 const metric=q
 let agg=q.match(/^(total|sum|average|mean|minimum|min|maximum|max|মোট|গড়|সর্বোচ্চ|সর্বনিম্ন|যোগফল)(?: of)? (.+)$/u)
 if(!agg){const rev=q.match(/^(.+) (মোট|গড়|সর্বোচ্চ|সর্বনিম্ন)$/u);if(rev)agg=[q,rev[2],rev[1]]}
 if(agg)q=agg[2]
 const op=/average|mean|গড়/.test(agg?.[1])?'average':/minimum|min|সর্বনিম্ন/.test(agg?.[1])?'min':/maximum|max|সর্বোচ্চ/.test(agg?.[1])?'max':'total'
 const norm=v=>String(v).trim().normalize('NFC').toLowerCase()
 const head=b.data[0],matches=term=>head.map((h,i)=>term(norm(h))?i:-1).filter(i=>i>=0)
 const find=key=>matches(h=>aliases[key].some(a=>norm(a)===h))
 let cols=matches(h=>h===q)
 const key=aliases.findIndex(a=>a.some(x=>norm(x)===q))
 if(!cols.length&&key>=2&&key<=6)cols=find(key)
 const net=/^(?:profit|net profit|profit margin|margin|লাভ|মুনাফা|লাভের হার|net sales)$/.test(q)&&!cols.length
 if(!net&&(!cols.length||(!agg&&![2,3,4,5,6].includes(key)&&!period&&!company&&!follow)))return
 if(net&&op!=='total')return
 const di=find(0),ci=find(1)
 if(period){
 if(di.length!==1)throw Error('Specify one Date column to filter by date.')
 const d=new Date(now)
 if(/month|মাস/.test(period)){
 d.setDate(1);if(/last|গত/.test(period))d.setMonth(d.getMonth()-1)
 from=iso(d);d.setMonth(d.getMonth()+1);until=iso(d)
 }else if(/week|সপ্তাহ/.test(period)){
 d.setDate(d.getDate()-(d.getDay()+6)%7);from=iso(d);d.setDate(d.getDate()+7);until=iso(d)
 }else{
 if(/yesterday|গতকাল/.test(period))d.setDate(d.getDate()-1)
 date=/^\d/.test(period)?asDate(period):iso(d)
 if(!date)throw Error('Check the date. Use YYYY-MM-DD.')
 }
 }
 if(company&&ci.length!==1)throw Error('Specify one Company column to filter by company.')
 const rows=b.data.slice(1).filter((r,i)=>{
 if(!r.some(x=>norm(x??'')))return false
 if(company&&norm(r[ci[0]]??'')!==company)return false
 if(!period)return true
 const v=asDate(String(r[di[0]]??'').split(/[T ]/)[0])
 if(!v)throw Error('Check the date in row '+(i+2)+'.')
 return date?v===date:v>=from&&v<until
 })
 const scope=[date||from&&from+' ≤ date < '+until,company].filter(Boolean).join(' · ')
 if(!rows.length)throw Error('No matching rows. '+scope)
 const subset={data:[head,...rows]}
 let text
 if(net){
 const map=mapping(subset),l=ledger(subset,map)
 if(!l?.hasSales||(!l.hasCost&&q!=='net sales')||l.bad.length||l.records.some(r=>r.incomplete)||[0,2,3,4,5,6,7].some(i=>find(i).length>1))throw Error('Check dates, sales and cost columns in Business overview before calculating profit.')
 const a=summary(l.records)
 text='Net sales '+(a.net/100).toFixed(2)+(q==='net sales'?'':' · Costs & expenses '+(a.spent/100).toFixed(2)+' · Profit '+(a.profit/100).toFixed(2)+' · Margin '+percent(a.margin))+' ('+rows.length+' rows)'
 }else{
 if(cols.length!==1)throw Error('Choose a unique column.')
 text=makePlan(subset,{op,column:head[cols[0]]}).answer
 }
 return {text:scope?scope+'\n'+text:text,metric,period,company}
}

async function readAnswerStream(response,onText){
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let buffer='',text='',done=false,last=0
 try{
 while(!done){
 const chunk=await reader.read()
 buffer+=decoder.decode(chunk.value,{stream:!chunk.done})
 if(buffer.length>150000)throw Error('Too much data in the response.')
 const lines=buffer.split(/\r?\n/);buffer=chunk.done?'':lines.pop()
 for(const line of lines){
 if(!line.startsWith('data:'))continue
 const data=line.slice(5).trim()
 if(data==='[DONE]'){done=true;break}
 if(!data)continue
 const obj=JSON.parse(data),choice=obj.choices?.[0]
 if(obj.error||choice?.finish_reason&&choice.finish_reason!=='stop')throw Error('Incomplete reply. Try a shorter request.')
 const delta=choice?.delta?.content
 if(typeof delta==='string')text+=delta
 if(text.length>24000)throw Error('Reply too long. Ask for a shorter answer.')
 if(text&&Date.now()-last>65){onText(text);last=Date.now()}
 if(choice?.finish_reason==='stop'){done=true;break}
 }
 if(chunk.done)break
 }
 if(!done||!text.trim())throw Error('Reply interrupted. Retry your question.')
 return {text}
 }finally{await reader.cancel().catch(()=>{})}
}
function fastChoice(id,list){
 const patterns={openai:/^gpt-[\d.]+-mini$/i,anthropic:/^claude-.*haiku/i,google:/^gemini-[\d.]+-flash$/i,groq:/^llama-3\.1-8b-instant$/i,openrouter:/:free$/i}
 return patterns[id]?list.filter(x=>patterns[id].test(x)&&!/preview|exp-|audio|search|vision|instruct-code/i.test(x)).sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))[0]:''
}

// Normalize unambiguous spoken spreadsheet instructions only. Keep the draft verbatim.
function spokenRequest(raw){
 let s=raw.replace(/^(?:(?:can|could|would) you (?:please )?|please |দয়া করে |দয়া করে |আমাকে )/i,'').replace(/[।.!?]+$/,'').trim()
 if(/^(?:ei |sob |shob |এই |সব )?(?:receipts?|photos?|files?|ছবি|রিসিট|রসিদ)(?:গুলো|gulo)? (?:diye |দিয়ে |দিয়ে |theke |থেকে )?(?:ekta |একটা )?(?:excel|এক্সেল)(?:\s*(?:sheet|শিট))? (?:banaw|banao|বানাও|বানিয়ে দাও|বানিয়ে দাও|করে দাও|kore dao)[.!?। -]*$/i.test(s)&&chatSources.has(chat()))return 'excel'
 if(/^(?:amake )?(?:ekta )?(?:excel|এক্সেল)(?:\s*(?:sheet|শিট))?\s+(?:banaw|banao|banau|banai dao|kore dao|বানাও|করে দাও)[.!?। -]*$/i.test(s)&&chatSources.has(chat()))return 'excel'
 const nums='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
 const bn='শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ'.split(' ')
 const number=x=>{const n=nums.indexOf(x.toLowerCase()),b=bn.indexOf(x);return n>=0?String(n):b>=0?String(b):digits(x)}
 const cell=x=>x.replace(/\b([A-Z])\s+([\p{L}\p{M}\p{N}]+)/giu,(all,col,n)=>/^\d+$/.test(number(n))?col+number(n):all)
 let m=cell(s).match(/^(?:set|change|edit|update)\s+(?:(?:the )?(?:value (?:in|of) )?cell )?([a-z]{1,2}\d+)\s+(?:to|as|=)\s+(.+)$/i)
 if(m&&/^(?:\d+(?:\.\d+)?|[\p{L}\p{M}\p{N}]+)$/u.test(m[2])&&/^\d+(?:\.\d+)?$/.test(number(m[2])))return 'Set '+m[1]+' to '+number(m[2])
 m=cell(s).match(/^(?:সেল )?([a-z]{1,2}[০-৯\d]+)\s*(?:সেলে|এ|তে|এর মান)\s*(.+?)\s*(?:বসাও|লিখে দাও|করে দাও|করো)$/i)
 if(m)return 'Set '+digits(m[1])+' to '+number(m[2])
 if(/^(?:create|make) (?:me )?(?:a |an )?(?:new )?(?:excel (?:spread)?sheet|spreadsheet|workbook)(?: for me)?$|^(?:একটা |একটি )?(?:নতুন )?এক্সেল শিট (?:তৈরি করো|বানাও|বানিয়ে দাও|বানিয়ে দাও)$/i.test(s)&&chatSources.has(chat()))return 'excel'
 if(/^(?:copy |insert |find |show |what is in |set .+ to \d+$|append to |make a pdf|open excel|add to (?:the )?sheet|খোলা শিট|আগের শিট|কলাম |সারি )/i.test(s)){
 s=cell(s).replace(/^(insert row )(\w+)$/i,(_,prefix,n)=>prefix+number(n))
 return s.replace(/^(copy [a-z]+\d+) (?:through|until) ([a-z]+\d+) (?:to|into) /i,'$1:$2 to ')
 }
 return raw
}

function freeLoginHost(){
 return ['averroes-sheet-ai.vercel.app','averroes-sheet-ai-ya7.brightgeode2048.chatgpt.site'].includes(location.hostname)
}
async function connectFree(provider,fields,err,quick){
 const button=$('freeLogin')
 if(!quick&&!confirm('Sign in on this tab? Save any unsaved files and drafts first.'))return
 button.disabled=true
 try{
  const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')
  const verifier=random(),nonce=random()
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))
  const challenge=btoa(String.fromCharCode(...new Uint8Array(hash))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  if(!button.isConnected||!$('modal').open)return
  sessionStorage.setItem('sheet.free.pkce',JSON.stringify({verifier,nonce,expires:Date.now()+600000}))
  const params=new URLSearchParams({callback_url:location.origin+'/',state:nonce,code_challenge:challenge,code_challenge_method:'S256'})
  location.assign('https://openrouter.ai/auth?'+params)
 }catch{err.textContent='Allow site storage or use an existing key.'}
 finally{button.disabled=false}
}
async function finishFree(params){
 const fail=msg=>{if(!$('modal').open)modelMenu(true);if($('aiError'))$('aiError').textContent=msg;else info(msg)}
 try{
  const pending=JSON.parse(sessionStorage.getItem('sheet.free.pkce')||'null')
  sessionStorage.removeItem('sheet.free.pkce')
  const code=params.get('code')
  if(!pending||!code||pending.expires<Date.now()||(params.has('state')&&params.get('state')!==pending.nonce))
   return fail('আবার Connect OpenRouter Free চাপুন। একই ট্যাবে অনুমতি দিন।')
  modelMenu(true)
  const button=$('freeLogin'),modal=$('modal'),provider=$('provider')
  button.disabled=true
  $('aiError').textContent='Connecting to OpenRouter…'
  const controller=new AbortController()
  const cancel=()=>controller.abort()
  provider.addEventListener('change',cancel,{once:true})
  modal.addEventListener('close',cancel,{once:true})
  const timer=setTimeout(cancel,25000)
  try{
   const res=await fetch('https://openrouter.ai/api/v1/auth/keys',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,code_verifier:pending.verifier,code_challenge_method:'S256'}),cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal})
   if(!res.ok)throw Error()
   const {key}=await res.json()
   if(typeof key!=='string'||!key.trim())throw Error()
   if(!button.isConnected||!modal.open||controller.signal.aborted)return
   resetAI()
   assistantSession={provider:'freeRouter',token:key,model:'openrouter/free'}
   $('aiLabel').textContent='AI · OpenRouter Free'
   closeDlg();info('OpenRouter Free connected for this session.')
  }catch{
   if(button.isConnected&&modal.open)fail('Could not connect. Try again or use an existing key.')
  }finally{clearTimeout(timer);button.disabled=false;modal.removeEventListener('close',cancel);provider.removeEventListener('change',cancel)}
 }catch{fail('Allow site storage and retry.')}
}
if(typeof window!=='undefined'&&window.addEventListener&&typeof location!=='undefined'&&freeLoginHost()){
 const params=new URLSearchParams(location.search)
 if(params.has('code')||params.has('error')||params.get('free')==='1'){
  history.replaceState(null,'','/')
  window.addEventListener('load',async()=>{
   if(!deviceEdition&&!hostedKit())return
   while(document.body.inert)await new Promise(r=>setTimeout(r,100))
   if(params.has('code')||params.has('error'))return finishFree(params)
   if(!$('modal').open)modelMenu(true)
  })
 }
}
