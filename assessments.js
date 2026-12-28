const pageNames=['Overview','Risk register','Compare','Assessment history','New assessment']
Object.assign(glyphs,{
 history:'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l4 2',
 swap:'M3 8h17l-4-4M21 16H4l4 4',
 shield:'M12 3 3 7v5q0 6 9 10 9-4 9-10V7Z M8 12l3 3 5-6'
})
const draft={title:'',scenario:'',ai:false}
const examples5=[
 ['Supplier onboarding','We plan to onboard a single packaging supplier within six weeks. Three warehouses depend on daily shipments. The proposed supplier has no alternate production site, and our team has two weeks of inventory.'],
 ['Cloud migration','Our retailer will move inventory data for 15 stores to a new cloud platform over one weekend. Two engineers will handle cutover. Backups run nightly, but the team has not tested recovery.'],
 ['Product launch','A small software company plans to launch a subscription app next month. One payment processor handles all renewals. Two staff members will support customers during business hours.']
]
function openReport(id,p=0){
 current=items.find(x=>x.id===id)
 localStorage.report=id
 other=items.find(x=>x!==current)
 route(p)
}
function create(){route(4)}
function creationPage(){
 shell()
 $('#main').innerHTML=`<div class="intro"><h1>New assessment</h1><p class="meta">Describe a decision, project or change and choose how to build your risk register.</p></div>
 <div class="composer"><form id="composer"><section>
 <h2>Business scenario</h2>
 <label for="name5">Assessment name</label>
 <input id="name5" name="title" required maxlength="80" placeholder="e.g. Warehouse expansion" value="${esc(draft.title)}">
 <div class="row"><label for="brief">Scenario details</label><span class="sub" id="characters"></span></div>
 <textarea id="brief" required name="scenario" maxlength="4000" rows="6" placeholder="What are you planning? Include the timeline, resources, dependencies and any safeguards already in place.">${esc(draft.scenario)}</textarea>
 <fieldset><legend>Assessment method</legend>
 <div class="methods">
 <label><input type="radio" name="method" value="manual" ${!draft.ai?'checked':''}><span>${svg('pen')}Manual entry</span><p>Start with a blank register and enter risks yourself.</p></label>
 <label><input type="radio" name="method" value="groq" ${draft.ai?'checked':''} ${ai?'':'disabled'}><span>${svg('spark')}Groq AI</span><p>Generate a draft with ratings, owners and suggested actions.</p></label>
 </div></fieldset>
 <p id="methodInfo" role="status"></p><p role="alert" tabindex="-1" id="createError"></p>
 <div class="composeEnd"><button type="button" onclick="route(0)">Back to overview</button><button class="primary" id="submit5">Create assessment ${svg('arrow')}</button></div>
 </section></form>
 <aside class="ideas" aria-label="Scenario guidance"><section><h2>Start with an example</h2><p>Load a fictional scenario, then adapt it to your project.</p>
 ${examples5.map(([title],i)=>`<button type="button" onclick="useExample(${i})">${svg('doc')}${title}${svg('arrow')}</button>`).join('')}
 <p id="replaceNote"></p></section>
 <section><h2>${svg('shield')}Before you submit</h2><p>Keep personal details, credentials and customer data out of the scenario.</p><p>Your completed assessment stays in the local database. Review any AI estimates before making decisions.</p></section></aside></div>
 <dialog id="working" aria-labelledby="workingTitle"><h2 id="workingTitle"></h2><p role="status"></p></dialog>`
 $('#composer').oninput=readDraft
 $('#composer').onsubmit=submitAssessment
 readDraft()
 refreshMethod()
}
function readDraft(){
 draft.title=$('#name5').value
 draft.scenario=$('#brief').value
 draft.ai=$('[name=method]:checked').value==='groq'
 $('#characters').textContent=draft.scenario.length+' / 4,000'
 $('#methodInfo').textContent=!ai?'Manual entry stays local. Configure GROQ_API_KEY and restart the server for AI drafts.':draft.ai?'Groq receives the scenario and generated context. This may use paid tokens.':'Manual entry stays local. No data will be sent to Groq.'
 $('#replaceNote').textContent=(draft.title||draft.scenario)?'Replacing a draft requires confirmation.':''
}
function useExample(i){
 if((draft.title||draft.scenario)&&!confirm('Replace the current draft with this example?'))return
 ;[$('#name5').value,$('#brief').value]=examples5[i]
 readDraft()
 $('#brief').focus()
}
async function refreshMethod(){
 if(page!==4)return
 const f=$('#composer')
 try{
  const res=await fetch('/data',{cache:'no-store'})
  if(!res.ok)throw Error()
  const data=await res.json()
  if(!f.isConnected)return
  ai=Boolean(data.ai)
  $('[value=groq]').disabled=!ai
  if(!ai)$('[value=manual]').checked=true
  $('.aiState b').textContent=ai?'Configured':'Off'
  readDraft()
 }catch{if(f.isConnected)$('#createError').textContent='Cannot reach the local server. Check the connection before submitting.'}
}
window.addEventListener('focus',refreshMethod)
async function submitAssessment(event){
 event.preventDefault()
 readDraft()
 const submit=$('#submit5'),dlg=$('#working'),error=$('#createError')
 if(submit.disabled)return
 if(!draft.title.trim()||!draft.scenario.trim()){error.textContent='Enter a name and scenario before continuing.';error.focus();return}
 submit.disabled=true
 error.textContent=''
 $('#workingTitle').textContent=draft.ai?'Generating your risk register':'Saving assessment'
 $('#working p').textContent=draft.ai?'Waiting for Groq to return the analysis for validation.':'Writing to local storage.'
 dlg.oncancel=e=>e.preventDefault()
 dlg.showModal()
 let saved=false
 try{
  const res=await fetch('/new',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)})
  const data=await res.json()
  if(!res.ok){error.textContent=data.error||'Unable to create this assessment.';return}
  saved=true
  const manual=!draft.ai
  Object.assign(draft,{title:'',scenario:'',ai:false})
  const response=await fetch('/data',{cache:'no-store'})
  if(!response.ok)throw Error()
  const refreshed=await response.json()
  items=refreshed.items;ai=refreshed.ai
  dlg.close()
  openReport(data.id,manual?1:0)
 }catch{
  error.textContent=saved?'Assessment saved. Reload the page to see it in history.':'Connection interrupted. Reload and check history before trying again.'
 }finally{
  if(dlg.open)dlg.close()
  submit.disabled=saved
  if(error.isConnected&&error.textContent)error.focus()
 }
}
function stats(x){
 const active=x.risks.filter(r=>r.status!=='Mitigated').sort((a,b)=>b.score-a.score||b.impact-a.impact)
 return {active,score:active.length?Math.round(active.reduce((total,r)=>total+r.score,0)/active.length):null,
  top:active[0],critical:active.filter(r=>r.level==='Critical').length}
}
const origin5=x=>x.source==='Groq'?'AI-generated · Groq':x.source
const pdf5=x=>moreButton(x)+(x.risks.length?`<a class="desktopTool" href="/pdf/${x.id}" aria-label="Export PDF for ${esc(x.title)}">${icon(4)}PDF</a>`:'')
function historyPage(){
 shell()
 $('#main').innerHTML=`<div class="intro"><h1>Assessment history</h1><p class="meta">Open a saved register, revisit its score changes or compare it with another assessment.</p></div>
 <section id="archive"><div class="regTools">
 <div class="searchBox">${svg('search')}<input type="search" id="findReport" aria-label="Search assessments" placeholder="Search name or scenario" oninput="showHistory()"></div>
 <select aria-label="Source" id="origin" onchange="showHistory()"><option value="">All sources</option><option value="Groq">Groq AI</option><option>Manual</option><option>Sample</option></select>
 <select aria-label="Sort history" id="sort5" onchange="showHistory()"><option>Latest snapshot</option><option>Highest score</option><option>Name</option></select></div>
 <div class="regCount row"><span id="found5" role="status"></span><button class="link" id="reset5" onclick="historyPage();$('#findReport').focus()">Clear filters</button></div>
 <div id="reports"></div></section>
 <p class="sub">Snapshots start when tracking begins and update when the rounded score, active risk count or active critical/high counts change. Times are local.</p>`
 showHistory()
}
function showHistory(){
 const q=$('#findReport').value.trim().toLowerCase(),src=$('#origin').value,sort=$('#sort5').selectedIndex
 const stamp=x=>x.history?.at(-1)?.at||''
 const results=items.filter(x=>(!src||src===x.source)&&[x.title,x.scenario].join(' ').toLowerCase().includes(q))
 .sort((a,b)=>sort===1?stats(b).score-stats(a).score:sort===2?a.title.localeCompare(b.title):stamp(b).localeCompare(stamp(a))||b.id-a.id)
 $('#found5').textContent=results.length+' of '+items.length+' assessments'
 $('#reset5').hidden=!(src||q||sort)
 $('#reports').innerHTML=results.map(x=>{
 const s=stats(x)
 const time=stamp(x)?new Date(stamp(x)).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Not recorded'
 return `<div class="historyRow"><div class="histMain">
 <div class="histTitle"><span class="appIcon">${svg(x.source==='Groq'?'spark':'doc')}</span>
 <div><button class="reportName" onclick="openReport(${x.id})">${esc(x.title)}</button>
 <p>${origin5(x)} · ${s.active.length} active of ${x.risks.length} risks</p></div></div>
 <div class="histScore">${s.score?`<b>${s.score}/25</b> ${pill(band(s.score))}`:'No active score'}${exposure(s.active)}</div>
 <div class="stamp"><p>Latest snapshot</p>${time}</div>
 <div class="actions">${pdf5(x)}<button aria-label="Open ${esc(x.title)}" onclick="openReport(${x.id})">Open ${svg('arrow')}</button></div></div>
 <div class="historyLinks"><button class="link" onclick="openReport(${x.id},1)">Risk register</button><button class="link" onclick="openReport(${x.id},2)">Compare</button></div>
 <details><summary>Scenario & score history</summary><p>${esc(x.scenario)}</p>${trend(x.history||[])}</details></div>`
 }).join('')||'<div class="empty"><h2>No matching assessments</h2><p>Try another search or clear the filters.</p></div>'
}
function swapReports(){
 ;[current,other]=[other,current]
 localStorage.report=current.id
 comparisonPage()
 $('#swap5').focus()
}
function pickReport(id,side){
 if(side===0){current=items.find(x=>x.id==id);localStorage.report=current.id}
 else other=items.find(x=>x.id==id)
 comparisonPage()
 $('#pick'+side).focus()
}
function comparisonPage(){
 shell()
 const intro='<div class="intro"><h1>Compare assessments</h1><p class="meta">Compare active exposure and decide where to act first.</p></div>'
 if(!other){$('#main').innerHTML=intro+'<section class="empty">Save a second assessment to compare risks. <button onclick="create()">New assessment</button></section>';return}
 const pair=[current,other], data=pair.map(stats),[a,b]=data
 const gap=Math.abs(a.score-b.score)
 const headline=!a.score||!b.score?'Both assessments need active risks for a score comparison.':!gap?'Both assessments have the same overall score.':`Assessment ${a.score>b.score?'A':'B'} scores ${gap} point${gap===1?'':'s'} higher on average.`
 $('#main').innerHTML=`<div class="row">${intro}<button id="swap5" onclick="swapReports()">${svg('swap')}Swap sides</button></div>
 <div class="twins">${pair.map((x,i)=>{
 const s=data[i],t=s.top
 return `<section class="compareCard">
 <label for="pick${i}" class="eyebrow">Assessment ${i?'B':'A'}</label>
 <select id="pick${i}" onchange="pickReport(this.value,${i})">${choices(x.id,items.filter(y=>y!==pair[1-i]))}</select>
 <div class="meta">${origin5(x)} · ${s.active.length} active of ${x.risks.length} risks</div>
 <div class="compareScore"><b>${s.score??'—'}</b> / 25 ${s.score?pill(band(s.score)):'No score'}${exposure(s.active)}</div>
 <div class="scoreTrack"><div style="width:${(s.score||0)*4}%"></div></div>
 <div class="focus5"><div class="eyebrow">Highest active risk</div>
 ${t?`<div class="row"><h2>${esc(t.title)}</h2>${pill(t.level)}</div>${confidenceTag(x,x.risks.indexOf(t))}<p>${esc(t.action)}</p><div class="owner">Owner <b>${esc(t.owner)}</b></div>`:'<p>No active risks recorded.</p>'}</div>
 <div class="row"><button class="link" onclick="openReport(${x.id},1)">View register ${svg('arrow')}</button>${pdf5(x)}</div>
 </section>`}).join('')}</div>
 <section class="delta5">${svg('compare')}<div><h2>${headline}</h2><p>Scores are rounded averages of unmitigated risks. Differences between scenarios do not establish a trend.</p></div></section>
 <section><h2>Risk profile</h2><div class="profile5"><b>Measure</b><b>A</b><b>B</b></div>
 ${[['Active risks',s=>s.active.length],['Critical and active',s=>s.critical],['Mitigated', (s,x)=>x.risks.length-s.active.length],['Total risks',(s,x)=>x.risks.length]].map(([label,get])=>`<div class="profile5"><span>${label}</span>${data.map((s,i)=>`<b>${get(s,pair[i])}</b>`).join('')}</div>`).join('')}</section>
 <div class="twins">${pair.map((x,i)=>`<section class="distribution"><div class="eyebrow">${i?'B':'A'} · ${esc(x.title)}</div>${summary(x)}<details><summary>Source scenario</summary><p>${esc(x.scenario)}</p><p>${esc(x.context)}</p></details></section>`).join('')}</div>`
}
