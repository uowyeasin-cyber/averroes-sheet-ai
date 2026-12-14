const assert=require('node:assert/strict')
global.run=require('./frontend/engine').run
global.now=()=>new Date().toLocaleTimeString()
const {executeJob}=require('./frontend/schedule')
let c={versions:[run('Create Sales with columns Item,Amount\nTea,5')],pos:0,events:[]},t={mode:'Automatic',time:0,pos:0,cmd:'Set B2 to 9'}
let job={...t}
executeJob(job,c,100)
assert.equal(job.status,'Completed')
assert.equal(c.versions[1].data[1][1],'9')
assert.equal(c.undoStack[0],0)
executeJob(job,c,100)
assert.equal(job.status,'Needs review')
for(let [mode,time,status,cmd] of [['Reminder',100,'Due'],['Manual',0,'Due'],['Automatic',80000,'Needs review'],['Automatic',0,'Needs review','Tea,9'],['Review first',0,'Preview ready','B2 = 14']]){
 let task={...t,pos:1,mode,cmd:cmd||t.cmd};executeJob(task,c,time);assert.equal(task.status,status)
}
assert.equal(c.pos,1)
assert.equal(c.pending.b.data[1][1],'14')
console.log('11 scheduling tests passed')
