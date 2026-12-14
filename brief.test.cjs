const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
let planned=[]
let context=vm.createContext({jobs:()=>planned,assert,planned,console})
for(let name of ['engine','report','dashboard','brief'])vm.runInContext(fs.readFileSync('frontend/'+name+'.js','utf8'),context)
vm.runInContext(`
let data={name:'Daily',data:[headers.slice(0,6),['2026-11-01','A','300','150','0','0'],['2026-12-01','A','200','90','10','20'],['2026-12-02','B','100','120','0','0']]}
let source={pos:0,versions:[data]},task={config:{map:mapping(data),company:''},time:+new Date(2027,0,1,8),monthly:true,header:data.data[0]}
prepareScheduled(task,source,task.time)
assert.equal(task.status,'Report ready');assert.equal(task.prepared.from,'2026-12-01');assert.equal(task.prepared.to,'2026-12-31');assert.equal(task.prepared.s.profit,6000);assert.equal(task.prepared.change.toFixed(2),'-6.67')
assert.equal(planned[0].time,+new Date(2027,1,1,8))
let staff=summaryText(task.prepared,{role:'Team',lang:'en',tone:'Concise'}),boss=summaryText(task.prepared,{role:'Manager',lang:'bn',tone:'Formal'})
assert(!staff.includes('Profit'));assert(!staff.includes('costs'));assert(boss.includes('লাভ'));assert(boss.includes('$60.00'))
console.log('10 report checks passed')
`,context)
