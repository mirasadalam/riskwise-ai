const $=s=>document.querySelector(s), esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let items, ai, current, page=0, filter='',query='',other
const levels=['Critical','High','Moderate','Low'],colors=['#df5066','#f28c43','#edbb35','#20b392']
const sel=(a,v)=>a.map(x=>`<option ${x==v?'selected':''}>${esc(x)}</option>`).join('')
const choices=(id,list=items)=>list.map(x=>`<option value="${x.id}" ${id==x.id?'selected':''}>${esc(x.title)}</option>`).join('')
const count=(x,l)=>x.risks.filter(r=>r.level===l).length
function go(p){resetFilters();page=p;filter=query='';draw()}
function choose(id){current=items.find(x=>x.id==id)||items[0];localStorage.report=current.id;other=items.find(x=>x!==current);go(page)}
async function load(id){({items,ai}=await (await fetch('/data')).json());choose(id||localStorage.report)}
const icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M12 3 2 21h20Z M12 10v4 M12 17v.5','M3 17l7-7 4 4 7-8 M15 6h6v6','M12 3 3 7v5q0 6 9 10 9-4 9-10V7Z M8 12l3 3 5-6','M12 3v12 M7 10l5 5 5-5 M3 16v5h18v-5']
const icon=i=>`<svg width="${i===4?16:23}" height="${i===4?16:23}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i]}"/></svg>`
function summary(x){
 const total=x.risks.length,nums=levels.map(l=>count(x,l))
 let at=0
 const stops=nums.map((n,i)=>{let start=at;at+=100*n/(total||1);return colors[i]+' '+start+'% '+at+'%'}).join(',')
 return `<h2>Severity breakdown</h2><p>All recorded risks, including mitigated items</p>
 <div class="donut"><div class="ring" style="background:${total?'conic-gradient('+stops+')':'#eee'}"><div class="hole"><b>${total}</b><p>Total risks</p></div></div>
 <div class="legends">${levels.map((l,i)=>`<div class="legend ${l}"><span><u class="dot"></u>${l}</span><b>${nums[i]}</b><em>${Math.round(100*nums[i]/(total||1))}%</em></div>`).join('')}</div></div>
 <div class="tip">${total?`<b>${nums[0]+nums[1]} of ${total}</b> risks are high or critical. ${nums[0]+nums[1]?'Review their controls first.':''}`:'Add a risk to begin.'}</div>`
}
function draw(){
 const views=[overview,registerPage,comparisonPage,historyPage,creationPage]
 views[page]()
}
function modal(title,body,label,url,prepare){
 const dlg=$('dialog'),f=$('#form')
 f.innerHTML=`<div class="row"><h2 id="editorTitle">${title}</h2><button type="button" aria-label="Close editor" onclick="this.closest('dialog').close()">${svg('close')}</button></div>${body}<p id="error" role="alert"></p><button class="primary" style="margin-top:16px" type="submit">${label}</button>`
 dlg.setAttribute('aria-labelledby','editorTitle')
 f.onsubmit=async e=>{
  e.preventDefault()
  const b=f.querySelector('[type=submit]');b.disabled=true;b.textContent='Processing…'
  dlg.oncancel=ev=>ev.preventDefault(); f.querySelector('[type=button]').disabled=true
  let saved=false
  try{
   const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(prepare(Object.fromEntries(new FormData(f))))})
   const result=await res.json()
   if(!res.ok)throw Error(result.error||'Request failed')
   saved=true
   {
    const updated=await (await fetch('/data',{cache:'no-store'})).json()
    items=updated.items
    current=items.find(x=>x.id===result.id)
    other=items.find(x=>x!==current)
    dlg.close()
    draw()
    const target=document.querySelector('[data-risk="'+editing+'"]')||$('main h1')
    target.tabIndex=target.matches('h1')?-1:0
    target.focus()
    announceSaved(url==='/bulk'?'Selection updated':undefined)
   }
  }catch(err){
   $('#error').textContent=saved?'Saved. Reload the page to see the changes.':err instanceof TypeError?'Connection interrupted. Check the register before retrying.':err.message
   $('#error').tabIndex=-1
   $('#error').focus()
  }
  finally{b.disabled=saved;b.textContent=saved?'Saved':label;dlg.oncancel=null;f.querySelector('[type=button]').disabled=false}
 }
 if(!dlg.open)dlg.showModal()
}
function edit(index){
 editing=index; $('dialog').classList.add('drawer','editing')
 const r=current.risks[index]||{}
 const select=(k,label,choices)=>`<label>${label}<select name="${k}">${sel(choices,r[k]||3)}</select></label>`
 const field=(k,label,max)=>`<label>${label}${max?`<input required name="${k}" maxlength="${max}" value="${esc(r[k])}">`:`<textarea rows="2" name="${k}" required maxlength="400">${esc(r[k])}</textarea>`}</label>`
 modal(index<0?'Add risk':'Edit risk',field('title','Risk title',90)+
 '<div class="pair">'+select('category','Category',['Security','Operations','Financial','Compliance','Strategic'])+select('status','Status',['Open','In progress','Mitigated'])+'</div>'+
 '<div class="pair">'+select('likelihood','Likelihood · 1 rare to 5 almost certain',[1,2,3,4,5])+select('impact','Impact · 1 minor to 5 severe',[1,2,3,4,5])+'</div>'+
 field('reason','Reason and assumptions')+field('action','Mitigation plan')+field('owner','Owner role',65)+
 '<label>Evidence confidence<select name="confidence" aria-describedby="confidenceHelp" onchange="requireEvidence(this)">'+sel(confidenceLevels,current.reviews[index]?.confidence||'Unrated')+'</select></label>'+
 '<p id="confidenceHelp">How well does the evidence support likelihood? Low: assumption. Medium: indirect or partial evidence. High: direct, current evidence. Leave unrated until reviewed.</p>'+
 '<label><span id="evidenceLabel">Evidence or reference (optional)</span><textarea name="evidence" maxlength="800" rows="2">'+esc(current.reviews[index]?.evidence)+'</textarea></label>',
 'Save risk','/risk',({evidence,confidence,...risk})=>({id:current.id,index,revision:current.revision,evidence,confidence,risk:{...risk,likelihood:+risk.likelihood,impact:+risk.impact}}))
 requireEvidence($('#form [name=confidence]'))
}
function requireEvidence(select){
 const field=select.form.elements.evidence
 field.required=['Medium','High'].includes(select.value)
 $('#evidenceLabel').textContent='Evidence or reference '+(field.required?'(required)':'(optional)')
 field.oninput=()=>field.setCustomValidity(field.required&&!field.value.trim()?'Describe the evidence supporting this rating.':'')
 field.oninput()
}
setupRegister()
startDashboard()
