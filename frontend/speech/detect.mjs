// IDs from the pinned multilingual Whisper base generation_config.json.
export function languagePrompt(ids,scores){
 const n=ids[0].length,v=scores.data
 if(n>3)return scores
 const token=n===1?(v[50302]>v[50259]?50302:50259):n===2?50359:50363
 v.fill(-Infinity);v[token]=0
 return scores
}
export function segments(samples){
 // 20 ms frames, split on natural pauses. Keep some silence at the edges.
 const out=[];let start=-1,last=0
 for(let i=0;i<samples.length;i+=320){
 let power=0
 for(let j=i;j<Math.min(samples.length,i+320);j++)power+=samples[j]**2
 if(power/320>0.000025){
 if(start<0)start=Math.max(0,i-2560)
 last=i+320
 }
 if(start>=0&&(i-start>=384000||(i-last>=8000&&last-start>=24000))){
 out.push(samples.subarray(start,Math.min(i,last+3200)));start=-1
 }
 }
 if(start>=0&&last-start>4800)out.push(samples.subarray(start,last+3200))
 return out
}

// Stop degenerate decoding before a repeated phrase consumes the full token budget.
export function loopedTokens(seq){
 const end=seq.length
 for(let n=1;n<=Math.min(16,Math.floor((end-4)/4));n++){
 const required=n===1?8:4
 if(end-4<n*required)continue
 let match=true
 for(let j=1;j<=n*(required-1);j++)if(seq[end-j]!==seq[end-j-n]){match=false;break}
 if(match)return true
 }
 return false
}
export async function transcribe(model,audio,progress,locale='auto'){
 const parts=segments(audio),sentences=[]
 let uncertain=false
 for(const [i,part] of parts.entries()){
 progress(i+1,parts.length,sentences.join(' '))
 const limit=Math.min(360,Math.ceil(36+part.length/16000*18))
 const guard=(ids,scores)=>{
 if(loopedTokens(ids[0])||ids[0].length>=limit-1){
 uncertain=true
 scores.data.fill(-Infinity);scores.data[50257]=0
 }
 return scores
 }
 const options=locale==='auto'?{decoder_input_ids:[50258],logits_processor:[languagePrompt,guard]}:{language:locale,task:'transcribe',logits_processor:[guard]}
 const answer=await model(part,{...options,max_new_tokens:limit,do_sample:false})
 if(uncertain||!answer.text.trim())return {text:sentences.join(' '),uncertain:true}
 sentences.push(answer.text.trim())
 }
 return {text:sentences.join(' ').trim(),uncertain}
}
