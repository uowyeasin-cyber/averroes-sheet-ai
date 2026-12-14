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
export async function transcribe(model,audio,progress){
 const parts=segments(audio),sentences=[]
 for(const [i,part] of parts.entries()){
 progress(i+1,parts.length)
 const answer=await model(part,{decoder_input_ids:[50258],logits_processor:[languagePrompt],max_new_tokens:220,do_sample:false})
 sentences.push(answer.text.trim())
 }
 return sentences.join(' ').trim()
}
