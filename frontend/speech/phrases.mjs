// Batch the microphone stream into phrases. The output stays silent.
class PhraseInput extends AudioWorkletProcessor{
 constructor(){
 super()
 this.buf=new Float32Array(sampleRate*12)
 this.n=0;this.last=0;this.voiced=0
 this.port.onmessage=()=>{this.flush(true);this.finished=true}
 }
 flush(final){
 const data=this.voiced>=sampleRate*.12?this.buf.slice(0,Math.min(this.n,this.last+Math.floor(sampleRate*.18))):new Float32Array()
 this.n=this.last=this.voiced=0
 if(data.length||final)this.port.postMessage({data,final},[data.buffer])
 }
 process(inputs){
 if(this.finished)return false
 const x=inputs[0]?.[0];if(!x)return true
 if(this.n+x.length>this.buf.length)this.flush(false)
 this.buf.set(x,this.n);this.n+=x.length
 let power=0
 for(let i=0;i<x.length;i++)power+=x[i]*x[i]
 if(power/x.length>.000025){this.last=this.n;this.voiced+=x.length}
 if(!this.last&&this.n>sampleRate*.4){
 const keep=Math.floor(sampleRate*.18)
 this.buf.copyWithin(0,this.n-keep,this.n);this.n=keep
 }
 if(this.last&&this.n-this.last>sampleRate*(this.n>sampleRate*6 ? .48 : .85))this.flush(false)
 return true
 }
}
registerProcessor('sheet-phrases',PhraseInput)
