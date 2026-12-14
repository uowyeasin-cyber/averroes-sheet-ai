import {env,pipeline,TextStreamer} from './transformers.min.js'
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
 return pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{revision:'22942cb7d7ba4cc81bb4673549ca4d4614469b5e',device:'wasm',dtype:'q4',progress_callback:p=>{
 if(p.status==='progress'&&p.total>1e7)postMessage({loading:Math.round(p.progress)})
 }})
}
self.onmessage=async ({data})=>{
 try{
 engine??=prepare()
 const generate=await engine
 postMessage({working:true})
 const streamer=data.stream?new TextStreamer(generate.tokenizer,{skip_prompt:true,skip_special_tokens:true,callback_function:delta=>postMessage({delta})}):undefined
 const result=await generate(data.messages,{streamer,max_new_tokens:data.stream?320:192,do_sample:false,return_full_text:false})
 const output=result[0].generated_text
 postMessage({text:typeof output==='string'?output:output.at(-1).content})
 }catch{postMessage({error:true})}
}
