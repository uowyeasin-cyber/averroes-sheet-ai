// Only user-supplied provider keys. No access to workspace data or server credentials.
import {infer} from '../worker/index.mjs'
export const config={runtime:'edge'}
export default async function handle(req){
 if(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('X-Sheet-Action')!=='plan')return new Response(null,{status:403})
 const size=Number(req.headers.get('content-length'))
 if(!size||size>66000)return new Response(null,{status:413})
 return infer(req,true)
}
