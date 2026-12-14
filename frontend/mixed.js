let speechWorker,voiceExpiry
const mixedAvailable=()=>location.protocol==='https:'&&typeof Worker!=='undefined'
function unloadSpeech(){
 clearTimeout(voiceExpiry);speechWorker?.terminate();speechWorker=null
}
function mixedPrompt(){
 const bn=isBn()
 dialog('Auto · বাংলা + English','<p>'+(bn?'প্রথমবার প্রায় ১০০ MB ডাউনলোড হবে। অডিও ডিভাইসেই থাকে। কথা থামালে লেখা আসবে।':'First use downloads about 100 MB. Audio stays on your device. Pause to finish.')+'</p>'+button('mixedStart',bn?'মাইক চালু করুন':'Start microphone','','dark')+button('mixedFile',bn?'অডিও ফাইল বাছুন':'Choose audio file')+'<small>Whisper Base · Hugging Face &amp; jsDelivr · 3 min</small>')
}
function mixedFile(){
 const picker=document.createElement('input');picker.type='file';picker.accept='audio/*'
 picker.onchange=()=>{let f=picker.files[0];if(f&&!rec&&!busy)captureMixed(f)}
 picker.click()
}
function watchSpeech(){
 const Audio=window.AudioContext||window.webkitAudioContext
 let ctx,analyser,data,last=0,frames=0
 try{if(Audio){ctx=new Audio();ctx.resume().catch(()=>{})}}catch{}
 return {
 connect(stream){
 if(!ctx)return
 try{
 analyser=ctx.createAnalyser();analyser.fftSize=2048
 data=new Float32Array(analyser.fftSize)
 ctx.createMediaStreamSource(stream).connect(analyser)
 }catch{analyser=null}
 },
 paused(ms){
 if(!analyser||ctx.state!=='running')return false
 analyser.getFloatTimeDomainData(data)
 let energy=0
 for(const v of data)energy+=v*v
 if(energy/data.length>0.0001){last=ms;frames++}
 return frames>=3&&ms-last>=5000
 },
 close(){if(ctx){ctx.close().catch(()=>{});ctx=null;analyser=null}}
 }
}
async function captureMixed(file,account=null){
 clearRetryClip()
 let savedClip,loading='',modelError=false
 const controller=account?new AbortController():null
 if(!mixedAvailable())return voiceFallback('Open the hosted app for mixed speech or use your keyboard mic.')
 if(file&&file.size>8e6)return voiceFallback('Choose an audio clip under 8 MB.')
 let source=state,active=chat(),recorder,stream,interval,deadline,stopped=false,ended=false,decoding=false,started=0
 const monitor=file?null:watchSpeech()
 const parts=[],box=$('msg')
 const session={cancel:()=>end(),stop(){
 if(stopped)return
 stopped=true
 if(!recorder)return end()
 clearInterval(interval);info('Preparing audio…');$('finishVoice').hidden=true
 try{recorder.stop()}catch{return end('Recording stopped. Please retry.')}
 release();watch(5000)
 }}
 function watch(ms){clearTimeout(deadline);deadline=setTimeout(()=>end('Voice timed out. Try a shorter clip or use the keyboard mic.'),ms)}
 function release(){monitor?.close();stream?.getTracks().forEach(t=>t.stop())}
 function end(problem='',text=''){
 if(ended)return
 ended=true;controller?.abort();clearTimeout(deadline);clearInterval(interval)
 if(recorder?.state==='recording')try{recorder.stop()}catch{}
 release()
 if(!text&&!account)unloadSpeech()
 else voiceExpiry=setTimeout(unloadSpeech,120000)
 if(rec!==session)return
 rec=null;$('mic').classList.remove('on');$('voiceBar').hidden=true;$('finishVoice').hidden=false;box.readOnly=false
 if(source!==state||active!==chat())return
 info('')
 if(problem){voiceFallback(problem);retryClip(savedClip,active,account);return}
 if(text){
 box.value=[box.value.trimEnd(),text].filter(Boolean).join(' ')
 box.dispatchEvent(new Event('input',{bubbles:true}))
 info('')
 if(typeof sendAfterVoice!=='undefined'&&sendAfterVoice===session){sendAfterVoice=null;queueMicrotask(()=>{if(chat()===active&&!rec)send()})}
 }
 }
 async function decode(blob){
 if(ended)return
 savedClip=blob;stopped=true;decoding=true;watch(account?100000:300000);$('finishVoice').hidden=true
 if(account){
 info('Transcribing · '+aiProviders[account.provider])
 try{
 const form=new FormData()
 form.append('provider',account.provider);form.append('token',account.token);form.append('file',blob,'audio')
 const r=await fetch('/api/voice',{method:'POST',headers:{'X-Sheet-Action':'transcribe'},body:form,signal:controller.signal,redirect:'error'})
 if(!r.ok)return end(r.status===401?'Check your voice API key.':r.status===429?'Voice rate limit reached.':'Transcription failed. Check provider access or try Auto.')
 const text=(await r.json()).text.trim()
 return text&&!voiceNoise(text)?end('',text):end('No speech detected.')
 }catch{return end('Voice service unavailable.')}
 }
 info('Reading speech on this device…')
 try{
 const context=new OfflineAudioContext(1,1,16000)
 const audio=await context.decodeAudioData(await blob.arrayBuffer())
 if(ended)return
 if(audio.duration>182)return end('Please choose a recording under 3 minutes.')
 const samples=new Float32Array(audio.length)
 for(let ch=0;ch<audio.numberOfChannels;ch++){
 const channel=audio.getChannelData(ch)
 for(let i=0;i<samples.length;i++)samples[i]+=channel[i]/audio.numberOfChannels
 }
 let peak=0
 for(const n of samples)peak=Math.max(peak,Math.abs(n))
 if(peak<0.001)return end('Audio is silent. Check the microphone or choose a different clip.')
 if(peak<0.25){const gain=Math.min(12,0.65/peak);for(let i=0;i<samples.length;i++)samples[i]*=gain}
 if(modelError||!speechWorker)return end('Voice model unavailable. Check your connection and tap Retry recording.')
 speechWorker.postMessage({audio:samples},[samples.buffer])
 }catch{end('Could not decode audio. Try a WAV or MP3 file.')}
 }
 rec=session;clearTimeout(voiceExpiry);box.readOnly=true
 $('voiceBar').hidden=false;$('voiceFallback').hidden=true;$('mic').classList.add('on')
 $('finishVoice').textContent='Done · শেষ';$('cancelVoice').textContent='Cancel · বাতিল'
 $('finishVoice').hidden=!!file
 info('Starting…');watch(30000)
 try{
 if(!file){
 stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
 if(ended){release();return}
 monitor.connect(stream)
 recorder=new MediaRecorder(stream,{audioBitsPerSecond:64000})
 recorder.ondataavailable=e=>{if(!ended&&e.data.size)parts.push(e.data)}
 recorder.onstop=()=>{clearInterval(interval);release();decode(new Blob(parts,{type:recorder.mimeType}))}
 recorder.onerror=()=>end('Recording failed. Try a voice file or keyboard dictation.')
 recorder.start();started=Date.now()
 const tick=()=>{
 const secs=Math.floor((Date.now()-started)/1000)
 if(secs>=180||monitor.paused(Date.now()-started))return session.stop()
 info((account?aiProviders[account.provider]:'শুনছি · Listening')+' · '+secs+'s'+loading)
 }
 tick();interval=setInterval(tick,500);watch(185000)
 }
 if(account)return file?decode(file):undefined
 speechWorker??=new Worker('./speech/worker.mjs',{type:'module'})
 const failModel=()=>{
 if(ended)return
 unloadSpeech();modelError=true;loading=' · Model offline'
 if(decoding||file)end('Voice model unavailable. Check your connection and retry the recording.')
 }
 speechWorker.onerror=failModel
 speechWorker.onmessage=({data})=>{
 if(ended)return
 if(data.error)return failModel()
 if(data.ready){globalThis.speechReady=true;loading='';$('voiceNotice').hidden=true;return}
 if(data.loading!==undefined)loading=' · '+data.file+' '+data.loading+'%'
 if(data.text!==undefined){
 const t=data.text.trim()
 return !t||voiceNoise(t)?end('No clear speech detected. Try again closer to the microphone.'):end('',t)
 }
 if(!decoding)return
 if(data.index)info('Transcribing · '+data.index+' / '+data.count)
 else if(data.loading!==undefined)info('Loading voice model · '+data.file+' '+data.loading+'%')
 }
 if(file)await decode(file)
 else speechWorker.postMessage({prepare:true})
 }catch(e){end(e.name==='NotAllowedError'?(isBn()?'মাইক বন্ধ। সাইটের অনুমতিতে মাইক চালু করুন।':'Microphone blocked. Check site permissions.'):'Microphone unavailable. Try a recording or keyboard mic.')}
}
// Keep one failed recording in RAM for a short retry, never in saved chats or sync.
let retryTimeout
function clearRetryClip(){
 clearTimeout(retryTimeout)
 const b=$('retryClip')
 if(b){b.hidden=true;b.onclick=null}
}
window.clearRetryClip=clearRetryClip
function retryClip(blob,active,account){
 if(!blob?.size||blob.size>8e6)return
 const b=$('retryClip')
 if(!b)return
 b.hidden=false;b.textContent=isBn()?'আবার চেষ্টা':'Retry recording'
 b.onclick=()=>{
 clearRetryClip()
 if(active===chat()&&!rec&&!busy)captureMixed(blob,account&&typeof voiceAccount!=='undefined'&&voiceAccount===account?account:null)
 }
 retryTimeout=setTimeout(clearRetryClip,120000)
}
