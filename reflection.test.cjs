const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const code=fs.readFileSync('frontend/access.js','utf8').split('function advanceCard')[0]
vm.runInNewContext(code+';'+String.raw`
let last=-1
for(let j=0;j<300;j++){
 const d=nextDeck(last)
 assert.equal(d.length,cards.length);assert.equal(new Set(d).size,cards.length)
 assert.notEqual(d[0],last);last=d.at(-1)
}
assert.equal(new Set(cards.map(c=>c[1])).size,cards.length)
console.log(cards.length,'cards in 300 rotations')
`,{assert,console})
