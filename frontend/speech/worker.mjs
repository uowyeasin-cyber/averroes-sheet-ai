import {env,pipeline} from './transformers.min.js'
import {transcribe} from './detect.mjs'
let engine
async function prepare(){
 env.allowLocalModels=false
 const wasm=env.backends.onnx.wasm
 wasm.numThreads=1
 wasm.wasmPaths={mjs:new URL('./ort-wasm-simd-threaded.jsep.mjs',import.meta.url).href}
 const src='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/ort-wasm-simd-threaded.jsep.wasm'
 const response=await fetch(src,{integrity:'sha256-xGZV6KlK/EUzjUyyuEBHX4jlAS1SRQmRblBQecAL+jk=',credentials:'omit',cache:'force-cache'})
 if(!response.ok)throw Error('Speech runtime unavailable')
 wasm.wasmBinary=await response.arrayBuffer()
 return pipeline('automatic-speech-recognition','onnx-community/whisper-base',{revision:'27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c',device:'wasm',dtype:'q8',progress_callback:p=>{
 if(p.status==='progress'&&p.total>1e7)postMessage({loading:Math.round(p.progress),file:p.file.includes('encoder')?'Encoder':'Decoder'})
 }})
}
let pending=Promise.resolve()
self.onmessage=({data})=>{
 pending=pending.then(async()=>{
 engine??=prepare()
 const model=await engine
 if(!data.audio)return postMessage({ready:true})
 const result=await transcribe(model,data.audio,(index,count,partial)=>postMessage({index,count,partial}),data.locale)
 postMessage({...result,phrase:data.phrase})
 }).catch(()=>postMessage({error:true}))
}
