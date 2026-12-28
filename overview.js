const glyphs={
 overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 register:'M8 5H4v16h16V5h-4 M8 3h8v4H8z M8 12h8 M8 16h5',
 compare:'M3 19V9h4v10z M10 19V3h4v16z M17 19V6h4v13z',
 fold:'M3 4h18v16H3z M9 4v16 M16 9l-3 3 3 3',
 moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
 sun:'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1 1M19 19l1 1M4 20l1-1M19 5l1-1',
 arrow:'M4 12h15m-6-6 6 6-6 6',doc:'M5 2h10l4 4v16H5z M9 11h6M9 15h5',
 spark:'M11 3Q10 12 2 13Q10 14 11 22Q12 14 20 13Q12 12 11 3Z M19 2v6M16 5h6',
 info:'M12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20M12 11v5M12 7v.5',
 plus:'M12 4v16M4 12h16',down:'M6 9l6 6 6-6',menu:'M3 6h18M3 12h18M3 18h18'
}
function svg(k){return `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`}
function theme(){
 const pref=localStorage.theme||'light'
 document.body.dataset.theme=pref==='system'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):pref
 const t=$('#theme')
 if(t)t.innerHTML=svg(document.body.dataset.theme==='dark'?'moon':'sun')+pref[0].toUpperCase()+pref.slice(1)+svg('down')
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme)
function fold(){
 if(matchMedia('(max-width:900px)').matches){
  const open=document.body.classList.toggle('menuOpen')
  $('#menu').setAttribute('aria-expanded',String(open))
  if(open)$('#rail button').focus({preventScroll:true})
  else $('#menu').focus({preventScroll:true})
 }else{
  localStorage.folded=document.body.classList.toggle('folded')?'yes':'no'
  $('#fold').setAttribute('aria-expanded',String(localStorage.folded==='no'))
  labelSidebar()
 }
}
function labelSidebar(){
 const label=localStorage.folded==='yes'?'Expand sidebar':'Collapse sidebar'
 $('#fold').setAttribute('aria-label',label)
 $('#fold').title=label
 $('#fold span').textContent=label
}
function closeMenu(){
 document.body.classList.remove('menuOpen')
 $('#menu')?.setAttribute('aria-expanded','false')
}
document.addEventListener('focusin',event=>{
 if(document.body.classList.contains('menuOpen')&&!event.target.closest('#rail,#menu'))closeMenu()
})
const compact=matchMedia('(max-width:900px)')
function positionTheme(){
 const control=$('.theme')
 if(!control)return
 if(compact.matches)$('.railFoot').prepend(control)
 else $('.top').insertBefore(control,$('.top').lastElementChild)
}
compact.addEventListener('change',()=>{closeMenu();positionTheme()})
function recentLinks(){
 const used=new Set()
 return [...items].reverse().slice(0,6).map(x=>{
  const words=x.title.match(/[\p{L}\p{N}]+/gu)||[]
  const base=(words.length>1?words.slice(0,2).map(w=>[...w][0]):[...(words[0]||'A')].slice(0,2)).join('').toUpperCase()
  let label=base,n=1
  while(used.has(label))label=base+(++n)
  used.add(label)
  const title=esc(x.title)
  return `<button title="${title}" aria-label="${esc(label)} ${title}" class="${x===current?'chosen':''}" onclick="openReport(${x.id},page===1?1:0)"><b class="initials" aria-hidden="true">${esc(label)}</b> <span>${title}</span></button>`
 }).join('')
}
function moreButton(x){
 return `<button class="moreBtn" aria-haspopup="dialog" aria-label="More options for ${esc(x.title)}" onclick="moreActions(${x.id})">More ${svg('down')}</button>`
}
function moreActions(id){
 const x=items.find(item=>item.id===id),dlg=$('dialog')
 $('#form').innerHTML=`<div class="row"><h2 id="moreTitle">More options</h2><button type="button" onclick="this.closest('dialog').close()">Close</button></div>
 <p>${esc(x.title)}</p><div class="moreList">
 <button type="button" onclick="guide(${id})">${svg('info')}Scenario & scoring</button>
 ${x.risks.length?`<a href="/pdf/${id}">${icon(4)}Export PDF</a>`:''}</div>`
 dlg.setAttribute('aria-labelledby','moreTitle')
 dlg.showModal()
}
function route(p,cell=''){
 document.body.classList.remove('menuOpen')
 resetFilters();filter=cell;query='';page=p;draw()
 const target=$('main h1')
 if(target){target.tabIndex=-1;target.focus({preventScroll:true})}
 window.scrollTo(0,0)
}
function shell(){
 closeMenu()
 document.title=pageNames[page]+' | RiskWise AI'
 $('#shell').innerHTML=`<a class="skip" href="#main">Skip to content</a>
 <div class="menuShade" aria-hidden="true" onclick="fold()"></div>
 <div id="rail" role="navigation" aria-label="Workspace"><div class="brand"><span class="mark" aria-hidden="true"><b></b><b></b><b></b></span><span>RiskWise <em>AI</em></span></div>
 <div class="railLabel">Workspace</div>
 ${[0,1,3,2].map(i=>{const n=pageNames[i];return `<button aria-label="${n}" title="${n}" ${i!==page?'':'aria-current="page"'} onclick="route(${i})">${svg(['overview','register','compare','history'][i])}<span>${n}</span></button>`}).join('')}
 <div class="railLabel">Recent assessments</div><div class="recent">${recentLinks()}</div>
 <div class="railFoot"><div class="aiState">${svg('spark')}<span>Groq AI <b>${ai?'Configured':'Off'}</b></span></div>
 <button id="fold" aria-expanded="${localStorage.folded!=='yes'}" onclick="fold()">${svg('fold')}<span>Collapse sidebar</span></button></div></div>
 <div class="top" role="banner"><button id="menu" aria-controls="rail" aria-label="Menu" aria-expanded="false" onclick="fold()">${svg('menu')}</button>
 <span class="crumb">Workspace <span>/</span> <b>${pageNames[page]}</b></span>
 <label class="theme"><span id="theme"></span><select aria-label="Theme" onchange="localStorage.theme=this.value.toLowerCase();theme()">${sel(['Light','Dark','System'],(localStorage.theme||'light').replace(/^./,s=>s.toUpperCase()))}</select></label>
 ${page===4?'<button onclick="route(3)">View history</button>':`<button class="primary" aria-label="New assessment" onclick="create()">${svg('plus')}<span>New<span class="longNew"> assessment</span></span></button>`}</div>`
 document.body.classList.toggle('folded',localStorage.folded==='yes')
 labelSidebar()
 positionTheme()
 theme()
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('menuOpen')&&!$('dialog[open]'))fold()})
function band(v){return v>16?'Critical':v>9?'High':v>4?'Moderate':'Low'}
function pill(l){
 return `<span class="sev ${l}"><span class="bars" aria-hidden="true">${'<b></b>'.repeat(4-levels.indexOf(l))}</span>${l}</span>`
}
function matrix(){
 let html='<div class="vertical">Likelihood</div>'
 for(let l=5;l>0;l--){
  html+='<span>'+l+'</span>'
  for(let i=1;i<=5;i++){
   const level=band(l*i),k=current.risks.filter(x=>x.likelihood===l&&x.impact===i).length
   const desc=`${k} ${level.toLowerCase()} ${k===1?'risk':'risks'}, likelihood ${l}, impact ${i}`
   html+=`<button title="${desc}" aria-label="${desc}" class="${level}${k?'':' zero'}" onclick="route(1,'${l}x${i}')"><span>${k}</span> ${k?'<small>'+level+'</small>':''}</button>`
  }
 }
 return html+'<span></span><span></span>'+[1,2,3,4,5].map(n=>'<span>'+n+'</span>').join('')+'<span style="grid-column:3/8">Impact</span>'
}
function breakdown(h){
 return h.critical==null?'Severity counts unavailable':'Active: '+h.critical+' critical · '+h.high+' high'
}
function exposure(active){
 return '<span class="exposure">'+breakdown({critical:active.filter(r=>r.level==='Critical').length,high:active.filter(r=>r.level==='High').length})+'</span>'
}
function scoreMath(x){
 const {active,score}=stats(x)
 return active.length ? active.reduce((sum,r)=>sum+r.score,0)+' total points ÷ '+active.length+' active risks = '+score+'/25 after rounding. '+breakdown({critical:active.filter(r=>r.level==='Critical').length,high:active.filter(r=>r.level==='High').length}):'No active score.'
}
function trend(history){
 const points=history.filter(h=>h.value!=null),last=history.at(-1)
 const fmt=h=>new Date(h.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 const recorded=` <details><summary>View recorded changes</summary>${history.map(h=>`<p>${fmt(h)} · ${h.active} active · ${h.value??'No score'} · ${breakdown(h)}</p>`).join('')}</details>`
 if(!last?.value||points.length<2)return `<div class="baseline">${svg('compare')}${last?.value?'Baseline saved · Awaiting changes':'No active risks to track'}</div>${history.length>1?recorded:''}`
 const pos=i=>15+i*570/(history.length-1)
 const line=history.map((h,i)=>h.value?`${history[i-1]?.value?'L':'M'}${pos(i)} ${112-h.value*4}`:'').join(' ')
 return `<svg class="plot" viewBox="0 0 600 124" aria-label="Overall risk by saved change, in chronological order" role="img"><path d="M15 12H585 M15 62H585 M15 112H585" stroke="var(--line)"/><path d="${line}" stroke="currentColor" stroke-width="3" fill="none"/>${history.map((h,i)=>h.value?`<circle cx="${pos(i)}" cy="${112-h.value*4}" r="5" fill="currentColor"><title>${fmt(h)} — ${h.value}/25 · ${breakdown(h)}</title></circle>`:'').join('')}</svg><div class="row sub">${fmt(history[0])}<b>${fmt(last)}</b></div>
 ${recorded}`
}
function overview(){
 shell()
 const x=current,rs=x.risks
 const active=rs.map((r,i)=>({...r,i})).filter(r=>r.status!=='Mitigated').sort((a,b)=>b.score-a.score||b.impact-a.impact)
 const top=active[0],v=active.length?Math.round(active.reduce((n,r)=>n+r.score,0)/active.length):0
 const categories=[...new Set(rs.map(r=>r.category))].map(c=>[c,rs.filter(r=>r.category===c).length]).sort((a,b)=>b[1]-a[1])
 const source=x.source==='Groq'?'AI-generated draft · Groq':x.source+' assessment'
 $('#main').innerHTML=`
 <div class="row intro"><div><h1>${esc(x.title)}</h1><div class="meta">${x.source==='Groq'?svg('spark'):svg('doc')}${source} <span>·</span> ${active.length} active of ${rs.length} risks</div></div>
 <div class="actions">${moreButton(x)}<button class="desktopTool" onclick="guide()">${svg('info')}Scenario & scoring</button>${rs.length?`<a class="desktopTool" href="/pdf/${x.id}">${icon(4)}Export PDF</a>`:''}</div></div>
 <section class="hero"><div class="metric">
 <div class="gauge"><svg viewBox="0 0 120 120" aria-hidden="true">
 <circle cx="60" cy="60" r="53" fill="none" stroke="var(--track)" stroke-width="9"/>
 <circle cx="60" cy="60" r="53" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="${v*4} 100" transform="rotate(-90 60 60)"/></svg>
 <div><b>${v||'—'}</b><span> / 25</span></div></div>
 <div><h2>Overall risk ${term('average')}</h2>${v?pill(band(v)):'No score'}<p>Active risk average</p>${exposure(active)}</div></div>
 ${top?`<div class="priority"><div class="eyebrow">Highest priority</div><h2>${esc(top.title)}</h2>
 <p>${esc(top.action)}</p><div class="owner">Owner <b>${esc(top.owner)}</b></div></div>
 <div class="review"><div><b>${top.score}/25</b> ${pill(top.level)}${confidenceTag(x,top.i)}</div>
 <button class="primary" onclick="inspectRisk(${top.i})">Review risk ${svg('arrow')}</button></div>`:
 `<div class="priority"><h2>${rs.length?'All risks mitigated':'No risks recorded'}</h2><p>Record a risk to include it in the active score.</p></div><button onclick="edit(-1)">Add risk</button>`}</section>
 <section class="priorities"><div class="row"><h2>Next risks</h2><button class="link" onclick="route(1)">View register ${svg('arrow')}</button></div>
 ${active.length>1?`<div class="gridRow heading"><span>Risk</span><span>Score</span><span>Owner</span><span>Recommended action</span><span></span></div>`:''}
 ${active.slice(1,5).map(r=>`<button class="gridRow riskRow" onclick="inspectRisk(${r.i})"><span><b>${esc(r.title)}</b><small>${r.category}</small></span><span class="rating"><b>${r.score}</b>${pill(r.level)}${confidenceTag(x,r.i)}</span><span class="who">${esc(r.owner)}</span><span class="what">${esc(r.action)}</span>${svg('arrow')}</button>`).join('')||'<p class="empty">No additional active risks.</p>'}</section>
 <section class="trendCard"><div class="row"><h2>Risk trend</h2>${x.history.length>1?'<span class="sub">Last 12 recorded changes</span>':''}</div>${trend(x.history||[])}</section>
 <div class="analytics"><section><h2>Risk heatmap ${term('matrix')}</h2><p>All risks. Select a cell to filter the register.</p><div class="matrix" role="group" aria-label="Risk counts by likelihood and impact">${matrix()}</div><div class="mapKey" role="group" aria-label="Severity score ranges">${['Low','Moderate','High','Critical'].map((l,i)=>`<span class="${l}">${l} ${['1–4','5–9','10–16','17–25'][i]}</span>`).join('')}</div></section>
 <section><h2>Category breakdown</h2><p>All ${rs.length} risks, including mitigated items</p>
 ${categories.map(([c,n])=>`<div class="category"><div class="row">${c}<b>${n} · ${Math.round(n*100/rs.length)}%</b></div><div><div style="width:${100*n/rs.length}%"></div></div></div>`).join('')||'<p class="empty">No category data yet.</p>'}</section></div>`
}
function guide(id=current.id){
 const x=items.find(item=>item.id===id),dlg=$('dialog')
 $('#form').innerHTML=`<div class="row"><h2>Scenario & scoring</h2><button type="button" onclick="this.closest('dialog').close()">Close</button></div>
 <h3>Source · ${x.source==='Groq'?'Submitted scenario':x.source}</h3><p>${esc(x.scenario)}</p>${x.tokens!=null?`<p>Reported usage · ${x.tokens} tokens</p>`:''}
 ${x.context?`<h3>AI-generated context</h3><p>${esc(x.context)}</p><p>Groq drafts use the submitted scenario. Individual recommendations may include assumptions or human edits. No external evidence was retrieved.</p>`:''}
 <h3>How the score works</h3><p>${scoreMath(x)}</p><p>Pending and unverified suggestions count until rejected or mitigated. Rejected items can be restored in the register.</p><p>Likelihood × impact, each rated 1–5. The overall score is the mean of open and in-progress scores rounded to the nearest integer, with halves rounded up. No active risks means no score. Ties in the priority list favour higher impact. In the register you can instead break ties by reviewer confidence in the evidence for likelihood. Confidence never changes the score.</p>
 <p>Low 1–4 · Moderate 5–9 · High 10–16 · Critical 17–25</p>
 <p>History begins when tracking starts. Each point represents a saved change in the rounded score, active count or active critical/high counts. Spacing follows change order, not elapsed time.</p>`
 $('#form h2').id='guideTitle'
 dlg.setAttribute('aria-labelledby','guideTitle')
 if(!dlg.open)dlg.showModal()
 else $('#form button').focus()
}
async function startDashboard(){
 theme()
 $('#main').innerHTML='<div class="loading" role="status"><span>Loading assessments…</span><div></div><div></div></div>'
 try{await load()}catch{
 $('#main').innerHTML='<section role="alert"><h1>Could not load assessments</h1><p>Check that the local RiskWise server is running, then retry. Your saved data has not been changed.</p><button onclick="startDashboard()">Retry</button></section>'
 }
}


function term(key,suffix=""){
 const explanations={
  confidence:['Evidence confidence','How well the evidence supports likelihood. Low means an assumption, Medium means partial support and High means direct, current support. Unrated means no judgment yet. Confidence never changes the score.'],
  average:['Overall risk','The rounded mean of open and in-progress risk scores. Mitigated and rejected items are excluded.'],
  matrix:['Heatmap','Rows show likelihood. Columns show impact. Select a cell to see its risks, including mitigated ones.'],
  rating:['Risk score','Likelihood measures how likely the event is. Impact measures how serious it would be. Multiply the two ratings, each from 1 to 5.'],
  status:['Mitigated','A mitigated risk stays in the register with its rating but leaves the active average.']
 }
 const [name,description]=explanations[key]
 key+=suffix
 return '<button type="button" class="tipBtn" aria-label="Explain '+name+'" aria-describedby="tip-'+key+'" onfocus="showTerm(this)" onmouseenter="showTerm(this)" onclick="showTerm(this)">'+svg('info')+'</button><span id="tip-'+key+'" role="tooltip" class="termText" hidden>'+description+'</span>'
}
function hideTerm(){
 document.querySelectorAll('.termText').forEach(el=>el.hidden=true)
}
function showTerm(button){
 hideTerm()
 const box=button.nextElementSibling
 box.hidden=false
 const r=button.getBoundingClientRect()
 box.style.left=Math.max(8,Math.min(innerWidth-box.offsetWidth-12,r.left-14))+'px'
 box.style.top=(r.bottom+box.offsetHeight+10<innerHeight?r.bottom:Math.max(6,r.top-box.offsetHeight))+'px'
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('.termText:not([hidden])')){e.preventDefault();hideTerm()}
},true)
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.tipBtn,.termText'))hideTerm()},true)
document.addEventListener('focusin',e=>{if(!e.target.closest('.tipBtn'))hideTerm()})
document.addEventListener('pointerout',e=>{
 if(e.target.closest('.tipBtn,.termText')&&!e.relatedTarget?.closest?.('.tipBtn,.termText')&&!document.activeElement.matches('.tipBtn'))hideTerm()
})
window.addEventListener('resize',hideTerm)
document.addEventListener('scroll',hideTerm,true)

