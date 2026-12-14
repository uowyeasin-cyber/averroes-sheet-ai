function reportName(d){
 let source=(d.source+'_'+d.scope).replace(/[^\p{L}\p{N}\p{M}-]+/gu,'_').slice(0,66)
 return [d.sample?'SAMPLE':'Financial',source,d.label,d.from,d.hour?d.hour+'00':d.to===d.from?'':d.to].filter(Boolean).join('_')
}
function metrics(d,g){
 return [g.company,g.count,d.hasSales?g.sales/100:null,g.refund/100,d.hasCost?g.spent/100:null,d.complete?g.profit/100:null,d.complete?g.margin:null,d.s.sales?100*g.sales/d.s.sales:null]
}
const periodText=d=>d.hour?d.from+' · '+d.hour+':00–'+d.hour+':59':d.from===d.to?d.from:d.from+' – '+d.to
async function reportExcel(d){
 let wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Management summary'),tb=wb.addWorksheet('Company performance')
 ws.columns=[{width:32},{width:60}]
 let g=d.s
 ;[['Management report',d.sample?'SAMPLE DATA':'USD'],['Source',d.source],['Reporting period',periodText(d)],['Company filter',d.scope],['Transactions',g.count],['Gross sales',d.hasSales?g.sales/100:null],['Refunds',g.refund/100],['Net sales',d.hasSales?g.net/100:null],['Direct costs',d.hasCost?g.cost/100:null],['Operating expenses',d.hasCost?g.expense/100:null],['Recorded costs',d.hasCost?g.spent/100:null],['Operating profit / loss',d.complete?g.profit/100:'Unavailable'],['Profit margin',d.complete&&g.margin!=null?g.margin/100:'Unavailable'],['Sales change vs previous period',d.change==null?'Unavailable':percent(d.change)],['Rows excluded',d.skipped],['Basis','Recorded amounts only. Costs are not allocated across companies.']].forEach(r=>ws.addRow(r))
 for(let i=6;i<=12;i++)ws.getCell('B'+i).numFmt='#,##0.00;[Red](#,##0.00)'
 ws.getCell('B13').numFmt='0.0%'
 tb.columns=[32,17,18,18,18,18,18,18].map(width=>({width}))
 tb.addRow(['Company','Transactions','Gross sales','Refunds','Costs','Profit / loss','Margin','Sales share'])
 for(let g of d.groups){let vals=metrics(d,g);for(let j of [6,7])if(vals[j]!=null)vals[j]/=100;tb.addRow(vals)}
 for(let j=3;j<=8;j++)tb.getColumn(j).numFmt=j>=7?'0.0%':'#,##0.00;[Red](#,##0.00)'
 for(let sh of [ws,tb]){sh.views=[{state:'frozen',ySplit:1}];sh.getRow(1).height=26;sh.getRow(1).eachCell(c=>{c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF135B4D'}};c.font={bold:true,color:{argb:'FFFFFFFF'}}})}
 tb.autoFilter='A1:H'+(d.groups.length+1)
 return wb.xlsx.writeBuffer()
}
function pdfBytes(images){
 let enc=new TextEncoder(),out=[],pos=0,offsets=[0]
 function add(s){let a=typeof s==='string'?enc.encode(s):s;out.push(a);pos+=a.length}
 function obj(i,body){offsets[i]=pos;add(i+' 0 obj\n'+body+'\nendobj\n')}
 add('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
 obj(2,'<< /Type /Pages /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] /Count '+images.length+' >>')
 images.forEach((img,i)=>{
 let k=3+i*3,c='q 842 0 0 595 0 0 cm /Im Do Q\n'
 obj(k,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im '+(k+2)+' 0 R >> >> /Contents '+(k+1)+' 0 R >>')
 obj(k+1,'<< /Length '+c.length+' >>\nstream\n'+c+'endstream')
 offsets[k+2]=pos;add((k+2)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width 1684 /Height 1190 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+img.length+' >>\nstream\n');add(img);add('\nendstream\nendobj\n')
 })
 let xref=pos;add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
 offsets.slice(1).forEach(p=>add(String(p).padStart(10,'0')+' 00000 n \n'))
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
 return new Blob(out,{type:'application/pdf'})
}
function reportPDF(d){
 let canvas=document.createElement('canvas');canvas.width=1684;canvas.height=1190
 let ctx=canvas.getContext('2d'),pages=[],total=Math.ceil(d.groups.length/10),ink='#132d29',green='#126452',muted='#526963',s=d.s
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 function txt(str,x,y,size=22,color=ink,bold=false,right=false,width=1500){ctx.fillStyle=color;ctx.font=(bold?'600 ':'400 ')+size+'px system-ui,sans-serif';ctx.textAlign=right?'right':'left';ctx.fillText(String(str),x,y,width)}
 for(let p=0;p<total;p++){
 rect(0,0,1684,1190,'white');rect(0,0,1684,14,green)
 txt('AVERROES   /   SHEET AI     •     '+d.label.toUpperCase()+' REPORT     /     USD',72,76,22,green,true)
 txt(d.sample?'SAMPLE DATA':'MANAGEMENT REPORT',1612,76,22,d.sample?'#ab4e21':muted,true,true)
 txt('Business performance',72,150,49,ink,true)
 txt(periodText(d),1612,147,29,ink,true,true,740)
 txt(d.source+'   /   '+d.scope+'   /   '+s.count+' transactions',72,198,24,muted)
 ;[['Net sales',moneyDash(d.hasSales?s.net:null)],['Recorded costs',moneyDash(d.hasCost?s.spent:null)],['Profit / loss',moneyDash(d.complete?s.profit:null)],['Profit margin',percent(d.complete?s.margin:null)]].forEach(([k,v],i)=>{let x=72+i*388;rect(x,235,372,132,'#edf5f2');txt(k,x+24,282,22,muted);txt(v,x+24,338,36,i===2&&s.profit<0?'#ab422a':green,true,false,330)})
 txt('Company performance',72,430,29,ink,true);rect(72,460,1540,54,green)
 let xs=[92,480,685,866,1070,1276,1424,1592]
 function row(a,y,h=false){a.forEach((val,j)=>txt(val,xs[j],y,h?20:21,h?'white':ink,h||j===0,j>0,j===0?290:xs[j]-xs[j-1]-16))}
 row(['Company','Entries','Gross sales','Refunds','Costs','Profit / loss','Margin','Share'],496,true)
 d.groups.slice(p*10,p*10+10).forEach((g,i)=>{if(i%2===0)rect(72,514+i*48,1540,48,'#f5f7f6');row(metrics(d,g).map((v,j)=>j<2?v:j>=6?percent(v):moneyDash(v==null?null:Math.round(v*100))),546+i*48)})
 txt('Profit = sales − refunds − recorded costs. Margin uses net sales. Share uses gross sales.',72,1048,21,muted)
 txt((d.complete?'Recorded amounts only.':'Incomplete data. Profit and margin unavailable.')+' Excluded rows: '+d.skipped+'. Costs stay with the recorded company.',72,1083,21,muted)
 txt('Prepared '+new Date().toLocaleString()+(d.change!=null?'    /    Net sales vs previous period: '+percent(d.change):''),72,1144,19,muted);txt((p+1)+' / '+total,1612,1144,20,muted,true,true)
 pages.push(Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.92).split(',')[1]),c=>c.charCodeAt(0)))
 }
 return pdfBytes(pages)
}
async function exportReport(d,type){
 let excel=type==='xlsx',filename=reportName(d)+(excel?'.xlsx':'.pdf')
 if(!excel&&d.groups.length>300){$('reportStatus').textContent='For more than 300 companies, use Excel or filter the report.';return}
 let file=excel?new File([await reportExcel(d)],filename,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}):new File([reportPDF(d)],filename,{type:'application/pdf'})
 if(type==='share'&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:filename});return}
 let link=document.createElement('a');link.download=filename;link.href=URL.createObjectURL(file);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 if($('reportStatus'))$('reportStatus').textContent=(type==='share'?'File sharing unavailable. Attach the downloaded PDF manually. ':'Download prepared · ')+filename
}

// All lines are wrapped and paginated, including Bengali grapheme clusters.
async function fullPDF(title,body){
 await document.fonts?.ready
 const canvas=document.createElement('canvas');canvas.width=1684;canvas.height=1190
 const ctx=canvas.getContext('2d'),pages=[]
 let y=0
 function start(){
 ctx.fillStyle='#fff';ctx.fillRect(0,0,1684,1190)
 ctx.fillStyle='#006b57';ctx.font='bold 30px sans-serif';ctx.fillText(title,64,68,1380)
 ctx.fillText(String(pages.length+1),1550,68)
 ctx.fillRect(64,92,1556,3);ctx.fillStyle='#142a2a';ctx.font='24px sans-serif';y=140
 }
 async function finish(){
 if(pages.length>=150)throw Error('Over 150 pages. Split this report.')
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92))
 pages.push(new Uint8Array(await blob.arrayBuffer()))
 }
 start()
 const seg=Intl.Segmenter&&new Intl.Segmenter()
 for(let line of body.replace(/\t/g,'    ').split('\n')){
 do{
 if(y>1135){await finish();start()}
 let part=line.slice(0,200)
 if(part.length<line.length||ctx.measureText(part).width>1540){
 part=''
 for(const g of seg?seg.segment(line.slice(0,400)):Array.from(line)){
 const next=part+(g.segment??g)
 if(part&&ctx.measureText(next).width>1540)break
 part=next
 }
 }
 ctx.fillText(part,64,y);y+=35;line=line.slice(part.length)
 }while(line)
 }
 await finish();return pdfBytes(pages)
}
