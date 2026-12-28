const confidenceLevels=['Unrated','Low','Medium','High']
function confidenceTag(x,i){
 const level=x.reviews[i].confidence
 return `<span class="confidence ${level==='Unrated'?'unrated':''}" title="Reviewer confidence in the evidence for likelihood">Confidence: ${esc(level)}</span>`
}
function compareRisk(a,b){
 if(order==='Risk name')return a.title.localeCompare(b.title)
 if(order==='Lowest score')return a.score-b.score
 const rank=r=>confidenceLevels.indexOf(current.reviews[r.i].confidence)
 const tie=order==='Score · Verify first'?rank(a)-rank(b):order==='Score · Strongest evidence'?rank(b)-rank(a):0
 return b.score-a.score||tie||b.impact-a.impact
}
let category='',progress='',order='Highest score',editing=-1
function resetFilters(){category=progress='';order='Highest score'}
function setupRegister(){
 const dlg=$('dialog')
 dlg.addEventListener('close',()=>{
  dlg.classList.remove('drawer','editing')
  dlg.removeAttribute('aria-labelledby')
  dlg.scrollTop=0
 })
 Object.assign(glyphs,{
  search:'M17 10a7 7 0 1 1-14 0a7 7 0 0 1 14 0ZM15 15l6 6',
  close:'M6 6l12 12M6 18L18 6',
  pen:'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',
  check:'M4 12l5 5L20 6',prev:'M14 6l-6 6 6 6',next:'M9 6l6 6-6 6'
 })
}
function announceSaved(message='Risk saved'){
 document.querySelectorAll('#main .saved').forEach(el=>el.remove())
 const msg=document.createElement('div')
 msg.className='saved';msg.setAttribute('role','status')
 const place=$('#register .regCount')
 if(place)place.append(msg)
 else $('#main').append(msg)
 msg.textContent=message
 setTimeout(()=>msg.remove(),3200)
}
function clearSearch(){
 resetFilters();filter=query='';registerPage();$('#searchRisk').focus()
}
function registerPage(){
 shell()
 const x=current,rs=x.risks,cell=filter.includes('x')
 const options=(label,values,value,field)=>`<select aria-label="${label}" onchange="${field}=this.selectedIndex?this.value:'';renderRows()">
 ${sel(['All '+label.toLowerCase(),...values],value)}</select>`
 $('#main').innerHTML=`<div class="row intro"><div><h1>Risk register</h1>
 <div class="meta">${svg('doc')}${esc(x.title)} · ${x.source==='Groq'?'AI-generated assessment · Groq':x.source+' assessment'}</div></div>
 <div class="actions">${moreButton(x)}${rs.length?`<a class="desktopTool" href="/pdf/${x.id}">${icon(4)}Export PDF</a>`:''}<button class="primary" onclick="edit(-1)">${svg('plus')}Add risk</button></div></div>
 ${x.rejected.length?`<details class="archive"><summary>Rejected suggestions (${x.rejected.length})</summary>
 ${x.rejected.map(({risk,review},i)=>`<div class="reviewBox"><b>${esc(risk.title)}</b><p>Confidence: ${esc(review.confidence)}</p><p>${esc(risk.reason)}</p><p>${esc(risk.action)}</p>
 ${changeLog(review)}<button onclick="decide(this,${i},'Restore')">Restore</button><span role="alert"></span></div>`).join('')}</details>`:''}
 <div class="bands" role="group" aria-label="Filter by severity">
 ${['All',...levels].map(l=>`<button data-band="${l}" aria-pressed="false" onclick="pickBand(this)">${l==='All'?'<strong>All risks</strong>':pill(l)}<b>${l==='All'?rs.length:count(x,l)}</b></button>`).join('')}</div>
 <section id="register">
 <div class="viewBar">
 <button id="views" onclick="viewDialog()">${svg('history')}Saved views</button>
 <button class="link" onclick="viewDialog(true)">Save view</button>
 <button id="csv" onclick="exportRows()">${icon(4)}Export CSV</button></div>
 <div class="regTools">
 <div class="searchBox">${svg('search')}<input id="searchRisk" type="search" aria-label="Search risks" placeholder="Search risk, owner or action" value="${esc(query)}" oninput="query=this.value;renderRows()"></div>
 ${options('Categories',[...new Set([...rs.map(r=>r.category),...(category?[category]:[])])].sort(),category,'category')}
 ${options('Statuses',['Open','In progress','Mitigated'],progress,'progress')}
 <select id="sortRisk" aria-label="Sort risks" onchange="order=this.value;registerPage();document.getElementById('sortRisk').focus()">${sel(['Highest score','Score · Verify first','Score · Strongest evidence','Lowest score','Risk name'],order)}</select></div>
 <div class="confidenceGuide">Evidence confidence ${term('confidence')}${order.startsWith('Score ·')?'<span>Equal scores: '+(order.endsWith('first')?'unrated, low, medium, high':'high, medium, low, unrated')+'</span>':''}</div>
 <div class="row regCount"><span role="status" id="resultCount"></span><span id="fromMatrix" ${cell?'':'hidden'}></span><button id="clearSearch" class="link" onclick="clearSearch()">Clear filters</button></div>
 <div id="selection" hidden><label><input type="checkbox" id="pickAll" onchange="selectVisible(this.checked)">Select all matches</label>
 <span id="selectionCount" role="status"></span><button class="link" id="resetSelection" onclick="selectVisible(false)">Clear selection</button>
 <button id="bulk" class="primary" onclick="bulkDialog()">Edit selected</button></div>
 <div class="entry columns" aria-hidden="true"><span>Risk</span><span>Score</span><span>Owner</span><span>Status</span><span>Recommended action</span></div>
 <div id="entries"></div></section>`
 renderRows()
}
function pickBand(button){
 const key=button.dataset.band
 filter=key==='All'||filter===key?'':key
 renderRows()
}
function filtered(){
 return current.risks.map((r,i)=>({...r,i})).filter(r=>
 (!filter||filter===r.level||filter===r.likelihood+'x'+r.impact)&&
 (!progress||r.status===progress)&&(!category||r.category===category)&&
 [r.title,r.category,r.owner,r.action,r.reason,r.status,r.level].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 .sort(compareRisk)
}
function renderRows(){
 const rows=filtered(),cell=filter.includes('x')
 document.querySelectorAll('[data-band]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.band===(filter||'All'))))
 $('#fromMatrix').hidden=!cell
 $('#fromMatrix').textContent=cell?'Heatmap · Likelihood '+filter[0]+' × impact '+filter[2]:''
 $('#clearSearch').hidden=!(filter||category||progress||query)
 $('#resultCount').textContent=rows.length+' of '+current.risks.length+' risks'
 $('#entries').innerHTML=rows.map(r=>`<div class="selectRow"><label><input class="pickRisk" type="checkbox" value="${r.i}" aria-label="Select ${esc(r.title)}" onchange="syncSelection()"></label><button class="entry" data-risk="${r.i}" aria-haspopup="dialog" onclick="inspectRisk(${r.i})">
 <span><b>${esc(r.title)}</b><span class="cat">${r.category}${xReviewLabel(r.i)}</span></span>
 <span class="rating"><b>${r.score}</b>${pill(r.level)}${confidenceTag(current,r.i)}</span>
 <span class="who">${esc(r.owner)}</span><span class="state">${esc(r.status)}</span>
 <span class="what">${esc(r.action)}</span>${svg('next')}</button></div>`).join('')||
 `<div class="empty"><h2>${current.risks.length?'No matching risks':'No risks yet'}</h2><p>${current.risks.length?'Clear filters or try another search.':'Add your first risk to start the register.'}</p>
 <button class="link" onclick="${current.risks.length?'clearSearch()':'edit(-1)'}">${current.risks.length?'Clear filters':'Add risk'}</button></div>`
 $('#selection').hidden=!rows.length
 syncSelection()
}
function inspectRisk(index){
 const x=current,r=x.risks[index],dlg=$('dialog'),f=$('#form')
 const list=page===1?filtered():x.risks.map((risk,i)=>({...risk,i})).filter(y=>y.status!=='Mitigated').sort((a,b)=>b.score-a.score||b.impact-a.impact).slice(0,5)
 const at=list.findIndex(y=>y.i===index)
 const review=x.reviews[index]
 const source=x.origins?.[index]||'Legacy',generated=x.source==='Groq'&&source!=='Manual'
 const origin=source==='Legacy'&&generated?'Groq assessment · Individual source unverified':source==='Manual'?'Manual entry':source==='Edited'?(generated?'AI assessment · Edited':'Edited entry'):generated?'AI-generated draft · Groq':x.source==='Sample'?'Illustrative sample':'Manual entry'
 const jump=(label,y,k)=>`<button type="button" aria-label="${label} risk" ${y?'onclick="inspectRisk('+y.i+')"':'disabled'}>${svg(k)}</button>`
 dlg.classList.add('drawer')
 dlg.setAttribute('aria-labelledby','riskTitle')
 f.onsubmit=e=>e.preventDefault()
 f.innerHTML=`<div class="drawerTop"><span class="eyebrow">Risk details</span><span>${at+1} of ${list.length}</span>
 ${jump('Previous',list[at-1],'prev')}${jump('Next',list[at+1],'next')}
 <button aria-label="Close" type="button" onclick="this.closest('dialog').close()">${svg('close')}</button></div>
 <div class="drawerBody" tabindex="0" role="region" aria-label="Risk analysis and evidence"><div class="row">${pill(r.level)}<span class="state">${r.status}</span></div>
 <h2 id="riskTitle" tabindex="-1">${esc(r.title)}</h2>
 <div class="meta">${r.category} · ${generated?svg('spark'):''}${origin}</div>
 <h3>Risk score ${term('rating')}</h3><div class="formula">${[['Likelihood',r.likelihood],['Impact',r.impact],['Score',r.score]].map(([t,n],i)=>`<div><span>${t}</span><b>${n}</b> / ${i===2?25:5}</div>`).join('')}</div>
 <div class="confidenceGuide">${confidenceTag(x,index)} ${term('confidence','Detail')}</div>
 <p class="subnote">Likelihood ${r.likelihood} × impact ${r.impact} = ${r.score}/25. ${r.status==='Mitigated'?'Excluded from the active average.':'Included in the active average.'}</p>
 ${review.state?`<div class="reviewBox"><b>Review · ${review.state}</b>
 <p>Rejecting removes this risk from the register and scores. Restore it from the register’s rejected list.</p>
 <div class="row">${review.state==='Accepted'?'':`<button type="button" class="primary" onclick="decide(this,${index},'Accept')">Accept</button>`}
 <button type="button" onclick="decide(this,${index},'Reject')">Reject</button></div><span role="alert"></span></div>`:''}
 <div class="plan"><h3>${svg('check')}Recommended action</h3><p>${esc(r.action)}</p><div class="owner">Owner <b>${esc(r.owner)}</b></div></div>
 <h3>${generated?svg('spark'):svg('info')}${generated&&source==='Groq'?'AI explanation':'Reason and assumptions'}</h3>
 <p>${esc(r.reason)}</p>
 ${generated&&source==='Legacy'?'<p class="subnote">This assessment predates per-risk edit tracking. The draft may include manual changes.</p>':''}
 <h3>${svg('doc')}Source & evidence</h3>
 <div class="sourceBox"><b>${x.source==='Sample'?'Sample scenario':'Submitted scenario'}</b><blockquote>${esc(x.scenario)}</blockquote></div>
 <p class="subnote">Scenario context is not independent evidence.</p>
 ${review.evidence?`<p><b>Reviewer evidence · Unverified</b></p><p>${esc(review.evidence)}</p>`:'<p>No reviewer evidence supplied.</p>'}
 <h3>Change history</h3>${changeLog(review)}</div>
 <div class="drawerFoot"><button type="button" onclick="this.closest('dialog').close()">Close details</button><button class="primary" type="button" onclick="openEditor(${index})">${svg('pen')}Edit risk</button></div>`
 if(!dlg.open)dlg.showModal()
 $('#riskTitle').focus({preventScroll:true})
 $('.drawerBody').scrollTop=0
}
function openEditor(index){
 const dlg=$('dialog')
 dlg.removeAttribute('aria-labelledby')
 edit(index)
 $('#form input').focus()
}

function xReviewLabel(i){
 const state=current.reviews[i].state
 return state?' · '+state:''
}
function changeLog(review){
 return [...review.events].reverse().map(event=>`<div class="changeItem"><b>${esc(event.action)}</b> · ${new Date(event.at).toLocaleString()}
 ${Object.entries(event.changes).map(([key,[before,after]])=>`<p>${esc(key)}: ${esc(before||'None')} → ${esc(after||'None')}</p>`).join('')}</div>`).join('')||'<p>No changes recorded since tracking began.</p>'
}
async function decide(button,index,action){
 const box=button.closest('.reviewBox'), dlg=$('dialog')
 const report=current
 const controls=box.querySelectorAll('button')
 controls.forEach(b=>b.disabled=true)
 box.querySelector('[role=alert]').textContent='Saving…'
 let saved=false
 try{
  const response=await fetch('/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:report.id,revision:report.revision,index,action})})
  const result=await response.json()
  if(!response.ok)throw Error(result.error||'Review failed')
  saved=true
  const fresh=await (await fetch('/data',{cache:'no-store'})).json()
  if(current!==report||!box.isConnected){announceSaved('Review saved. Reload to refresh.');return}
  items=fresh.items
  current=items.find(x=>x.id===report.id)
  other=items.find(x=>x!==current)
  if(dlg.open)dlg.close()
  draw()
  const target=$('main h1')
  target.tabIndex=-1
  target.focus()
  announceSaved({Accept:'Risk accepted',Reject:'Risk rejected · Restore in register',Restore:'Risk restored'}[action])
 }catch(error){
  const message=saved?'Saved. Reload to see changes.':error instanceof TypeError?'Connection interrupted. Reload to check the decision.':error.message
  if(box.isConnected)box.querySelector('[role=alert]').textContent=message
  else announceSaved(message)
  controls.forEach(b=>b.disabled=saved)
 }
}


function selectedIndices(){
 return [...document.querySelectorAll('.pickRisk:checked')].map(el=>Number(el.value))
}
function syncSelection(){
 const n=selectedIndices().length,total=document.querySelectorAll('.pickRisk').length
 $('#pickAll').checked=n>0&&n===total
 $('#pickAll').indeterminate=n>0&&n<total
 $('#bulk').disabled=!n
 $('#resetSelection').hidden=!n
 $('#selectionCount').textContent=n?n+' selected':''
 $('#csv').disabled=!total
 $('#csv').lastChild.textContent=n?'CSV · '+n+' selected':'Export CSV'
 $('#csv').title=n?'Export selected risks':'Export all matching risks'
}
function selectVisible(value){
 document.querySelectorAll('.pickRisk').forEach(el=>el.checked=value)
 syncSelection()
}
function bulkDialog(){
 const indices=selectedIndices()
 if(!indices.length)return
 editing=indices[0]
 const list=indices.map(i=>'<li>'+esc(current.risks[i].title)+'</li>').join('')
 modal('Edit selected risks','<p>Apply changes to '+indices.length+' selected risks. Blank fields stay unchanged.</p>'+
  '<details class="bulkList"><summary>Review selection</summary><ul tabindex="0" aria-label="Selected risks">'+list+'</ul></details>'+
  '<div class="statusHelp"><label for="batchStatus">Status</label>'+term('status')+'</div><select id="batchStatus" name="status"><option value="">Keep current status</option><option>Open</option><option>In progress</option><option>Mitigated</option></select>'+
  '<label>Owner<input name="owner" maxlength="65" placeholder="Keep current owner"></label>'+
  '<p>Mitigated risks leave the active score. Changed AI entries are marked Edited for review.</p>',
  'Apply changes','/bulk',values=>{
   const changes=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.trim()]).filter(([,v])=>v))
   if(!Object.keys(changes).length)throw Error('Choose a status or enter an owner first.')
   return {id:current.id,revision:current.revision,indices,changes}
  })
}
function viewDialog(create=false){
 const dlg=$('dialog'),form=$('#form'),key='riskwise.views.v1.'+current.id
 const title=create?'Save view':'Saved views'
 form.innerHTML='<div class="row"><h2 id="viewsTitle">'+title+'</h2><button type="button" onclick="this.closest(\'dialog\').close()">Close</button></div>'+
  '<p>Search, filters and sort order are saved in this browser for '+esc(current.title)+'.</p><div id="viewBody"></div><p role="alert" id="viewError"></p>'
 dlg.setAttribute('aria-labelledby','viewsTitle')
 form.onsubmit=event=>event.preventDefault()
 if(!dlg.open)dlg.showModal()
 const body=$('#viewBody'),error=$('#viewError')
 let views
 try{
  const raw=localStorage.getItem(key)
  views=JSON.parse(raw||'[]')
  if(!Array.isArray(views)||!views.every(v=>v&&['name','query','filter','category','progress','order'].every(k=>typeof v[k]==='string')))throw Error()
 }catch{error.textContent='Cannot read saved views. Check browser storage.';return}
 function persist(next){
  try{
   if((localStorage.getItem(key)||'[]')!==JSON.stringify(views)){
    error.textContent='Views changed in another tab. Close and reopen this window.'
    return false
   }
   localStorage.setItem(key,JSON.stringify(next))
   return true
  }catch{error.textContent='Could not save changes. Check available browser storage.';return false}
 }
 if(create){
  body.innerHTML='<label>View name<input required maxlength="50" name="viewName" placeholder="Example: Open critical risks"></label><button type="submit" class="primary">Save view</button>'
  form.querySelector('input').focus()
  form.onsubmit=e=>{
   e.preventDefault()
   const name=form.elements.viewName.value.trim()
   if(!name||views.some(v=>v.name.toLowerCase()===name.toLowerCase())){
    error.textContent='Enter a unique view name.';return
   }
   if(persist([...views,{name,filter,query,category,progress,order}])){
    dlg.close();announceSaved('View saved')
   }
  }
 }else{
  if(!views.length)body.innerHTML='<p>No saved views yet. Set filters in the register, then choose Save view.</p>'
  views.forEach((view,i)=>{
   const group=document.createElement('div')
   group.className='viewItem'
   group.innerHTML='<button type="button" class="link">'+esc(view.name)+'</button><button type="button" aria-label="Remove '+esc(view.name)+'">Remove</button>'
   group.firstChild.onclick=()=>{
    ;({filter,query,category,progress,order}=view)
    dlg.close();registerPage();$('#searchRisk').focus();announceSaved('View applied')
   }
   group.lastChild.onclick=()=>{
    if(group.lastChild.textContent==='Remove'){
     group.lastChild.textContent='Confirm removal'
     group.lastChild.setAttribute('aria-label','Confirm removal of '+view.name)
    }else if(persist(views.filter((_,j)=>j!==i)))viewDialog()
   }
   body.append(group)
  })
 }
}
function csvCell(value){
 let s=String(value??'')
 if(/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(s))s="'"+s
 return '"'+s.replaceAll('"','""')+'"'
}
function exportRows(){
 const selected=new Set(selectedIndices())
 const rows=filtered().filter(r=>!selected.size||selected.has(r.i))
 if(!rows.length)return
 const data=[['Assessment','Risk','Category','Likelihood','Impact','Score','Severity','Owner','Status','Recommended action','Assumptions','Review','Reviewer evidence','Evidence confidence']]
 for(const r of rows){
  const review=current.reviews[r.i]
  data.push([current.title,r.title,r.category,r.likelihood,r.impact,r.score,r.level,r.owner,r.status,r.action,r.reason,review.state,review.evidence,review.confidence])
 }
 const csv=data.map(row=>row.map(csvCell).join(',')).join('\r\n')
 const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a')
 a.href=url;a.download='riskwise-'+current.id+'-'+rows.length+'-risks.csv'
 a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
 announceSaved('CSV prepared · '+rows.length+' risks')
}
