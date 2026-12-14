const input=$('msg'),ghost=$('ghost'),accept=$('acceptHint')
let suggestion=null,composing=false
function findHint(value){
 if(value.length>512)return null
 let term=value.match(/[\p{L}\p{M}]+$/u)?.[0]||''
 if(!term||value.trim().length<2||state.suggestions===false)return null
 let prefix=value.trimStart(),lower=prefix.toLowerCase(),word=term.toLowerCase()
 let local=state.memory?chat().events.slice(-100).filter(e=>e.label==='Command'&&e.text.length<135&&!e.text.includes('\n')&&!/^Import /.test(e.text)).slice(-40).reverse().map(e=>e.text):[]
 let candidates=local.concat(['Create Sales with columns Date, Company, Sales, Cost, Expenses, Refunds, Time','Create Inventory with columns Product, Quantity, Price','Set D2 to 12.50','Add column Expenses','Rename file Monthly Sales','বিক্রি নামে ফাইল তৈরি করো কলাম তারিখ, কোম্পানি, বিক্রি, খরচ'])
 let full=candidates.find(s=>s.toLowerCase().startsWith(lower)&&s.length>prefix.length)
 if(full)return {output:value+full.slice(prefix.length),tail:full.slice(prefix.length)}
 if(term.length<2)return null
 let translations={ban:'বাংলাদেশ',bang:'বাংলাদেশ',bangla:'বাংলাদেশ',bangladesh:'বাংলাদেশ',dha:'ঢাকা',bik:'বিক্রি',kho:'খরচ',his:'হিসাব',tar:'তারিখ'}
 let bn=translations[word]
 if(bn)return {output:value.slice(0,-term.length)+bn,tail:' → '+bn}
 let words=['বাংলাদেশ','তারিখ','বিক্রি','কোম্পানি','পরিমাণ','মুনাফা','ব্যবসা','Expenses','Quantity','Company','Revenue','Refunds','Customer','Inventory','Supplier','Product','Transaction','Amount','Bangladesh']
 if(state.memory)words.unshift(...(book()?.data[0]||[]),...(state.headers||'').split(', '))
 let w=words.find(s=>s.length<=60&&s.toLowerCase().startsWith(word)&&s.length>term.length)
 return w?{output:value+w.slice(term.length),tail:w.slice(term.length)}:null
}
function dismissHint(){suggestion=null;ghost.replaceChildren();accept.hidden=true}
function refreshHint(){
 dismissHint()
 if(composing||document.activeElement!==input||input.selectionStart!==input.value.length||input.selectionEnd!==input.selectionStart)return
 suggestion=findHint(input.value)
 if(!suggestion)return
 let s=document.createElement('span');s.textContent=suggestion.tail;ghost.replaceChildren(document.createTextNode(input.value),s)
 ghost.style.width=input.clientWidth+'px';ghost.style.height=input.clientHeight+'px';ghost.scrollTop=input.scrollTop
 accept.textContent='Tab ↹  ·  '+suggestion.tail.replace(/^ → /,'');accept.hidden=false
}
function completeHint(){if(!suggestion)return;let v=suggestion.output;input.value=v;input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));dismissHint()}
input.addEventListener('keydown',e=>{if(e.isComposing||composing)return;if(e.key==='Escape')dismissHint();if(e.key==='Tab'&&!e.shiftKey&&suggestion){e.preventDefault();completeHint()}},true)
input.addEventListener('compositionstart',()=>{composing=true;dismissHint()})
input.addEventListener('compositionend',()=>{composing=false;refreshHint()})
for(let e of ['input','click','focus','scroll','select'])input.addEventListener(e,refreshHint)
input.addEventListener('keyup',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key))refreshHint()})
input.addEventListener('blur',()=>{if(!accept.matches(':hover'))dismissHint()})
accept.onpointerdown=e=>{e.preventDefault();completeHint()}
accept.onclick=completeHint
window.addEventListener('resize',refreshHint)
