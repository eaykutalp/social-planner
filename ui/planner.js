
const networks=['Instagram','LinkedIn','TikTok','YouTube','Facebook','X','Threads','Pinterest']
const contentTypes=['Carousel','Reels','Story','Post','Video','Shorts','Fotoğraf serisi','Makale','Topluluk','Zincir','Pin']
const networkIcon=net=>{
 const i=logos.findIndex(x=>x[0]===net)
 return `<img class="networkIcon" draggable="false" alt="${esc(net)}" src="${images.get('logo'+i)?.src||''}">`
}
function base(name){
 return {id:uid(),name,updated:Date.now(),status:0,date:'',time:'19:00',type:'Carousel',caption:'',shared:[]}
}
// Preserve all earlier destination-specific notes. One record now represents one calendar card.
function normalizePost(x){
 if(Array.isArray(x.shared))return
 const old=x.plans?.length?x.plans:[{net:'Instagram',date:x.date,time:x.time,caption:x.caption,type:x.type,status:x.status,notified:x.notified}]
 const primary=old.find(s=>s.date)||old[0]
 if(old.length>1)x.previousPlans=copy(old)
 x.shared=old.filter(s=>s.status===3&&networks.includes(s.net)).map(s=>s.net)
 Object.assign(x,{date:primary.date||'',time:primary.time||'19:00',status:primary.status===3?(primary.date?2:1):primary.status||0,
 type:primary.type||'Carousel',caption:primary.caption||'',notified:!!primary.notified})
 delete x.plans
}
const findPost=id=>db.posts.find(x=>x.id===id)
const statusOf=x=>x.shared.length?3:x.status
const stateTag=x=>`<span class="tag s${statusOf(x)}">${states[statusOf(x)]}</span>`
const ordered=(a,b)=>(a.date+a.time).localeCompare(b.date+b.time)
const openPost=id=>findPost(id).slides?edit(findPost(id)):details(id)
function checkboxes(x,form=false){
 const channels=networks.filter(n=>profile.channels.includes(n)||x.shared.includes(n))
 return `<div class="sharedList ${form?'fullChecks':''}" role="group" aria-label="Paylaştığım platformlar" onclick="event.stopPropagation()">${channels.map(n=>{
  const title=profile.handles?.[n]||n
  return `<label title="${esc(title)} · Paylaştım"><input type="checkbox" aria-label="${n} üzerinde paylaştım" value="${n}" ${x.shared.includes(n)?'checked':''} ${form?'onchange="syncStatus()"':`onchange="toggleShare('${x.id}',this)"`}><span>${networkIcon(n)}${form?n:''}</span></label>`
 }).join('')}</div>`
}
function toggleShare(id,el){
 const x=findPost(id)
 if(!x)return
 x.shared=networks.filter(n=>n===el.value?el.checked:x.shared.includes(n))
 const y=$('.page').scrollTop
 save();go();$('.page').scrollTop=y
}
function renderCards(list){
 if(!list.length)return `<div class="empty newEmpty">${icon('layers')}<h3>İlk tasarımını oluştur.</h3>${btn('plus','Yeni içerik','openResize(true)','outline')}</div>`
 return `<div class="grid">${list.map(x=>`<div class="card designCard" data-post="${esc(x.id)}" tabindex="0" onkeydown="if(event.target===this&&event.key==='Enter')this.click()" onclick="activateCard(this)">
    <button class="cardMore" title="İçerik işlemleri" aria-label="${esc(x.name)} işlemleri" aria-haspopup="menu" onclick="event.stopPropagation();cardActions(this)">${icon('ellipsis')}</button>
    <label class="cardTick" onclick="event.stopPropagation()"><input type="checkbox" aria-label="${esc(x.name)} seç" onchange="selectionCount()"></label>
    <div class="coverWell"><img class="thumb" src="${thumb(x,0,520)}"></div><h3 class="cut">${esc(x.name)}</h3>
    <div class="row spread"><small>${x.width||1080} × ${x.height||1350} · ${x.slides.length} sayfa</small>${stateTag(x)}</div>
    <button class="planLink" onclick="event.stopPropagation();details('${x.id}')">${icon('calendar-days')}${x.date?fmt(x.date)+' · '+x.time:'Planla'}${icon('chevron-right')}</button></div>`).join('')}</div>`
}
function renderHome(section,posts){
 const start=monday(new Date()),end=shift(start,6)
 const list=posts.filter(x=>x.date>=dateKey(start)&&x.date<=dateKey(end)).sort(ordered)
 section.innerHTML=`<div class="todayBanner"><div><small>${esc(profile.name)}</small>
 <h1>${fmt(today(),{day:'numeric',month:'long',weekday:'long'})}</h1></div>
 <div class="row">${btn('lightbulb','Fikir ekle','idea()','outline')}${btn('plus','Yeni içerik','openResize(true)','primary')}</div>${weekRibbon(start,list)}</div>
 <div class="panel homeWeek"><div class="row spread"><h2>Bu hafta <small>${list.length} içerik</small></h2>${btn('arrow-up-right','Takvim','go(1)')}</div>
 ${list.map(x=>`<div class="row weekEvent" data-post="${esc(x.id)}"><button class="grow" onclick="details('${x.id}')">
 <span>${fmt(x.date)} · ${x.time}</span>${x.slides?`<img class="weekCover" src="${thumb(x,0,90)}">`:icon('file-text')}<b class="cut grow">${esc(x.name)}</b>${x.date===today()?'<small>Bugün</small>':''}${stateTag(x)}</button>${checkboxes(x)}${postControls(x,false)}</div>`).join('')||
 `<div class="weekEmpty">${icon('calendar-days')}Bu hafta için henüz paylaşım yok. ${btn('plus','Planla','details()','outline')}</div>`}</div>
 <div class="row spread recents"><h2>Son tasarımlar</h2>${btn('arrow-up-right','Tümünü gör','go(2)')}</div>${renderCards(posts.filter(x=>x.slides).slice(0,8))}`
}
let kanban=false
function calendar(el){
 if(kanban)return board(el,db.posts.slice().sort(ordered))
 const first=new Date(focusDate.getFullYear(),focusDate.getMonth(),1),start=monday(week?focusDate:first)
 const list=db.posts.slice().sort(ordered),pending=list.filter(x=>!x.date)
 const event=x=>`<div draggable="true" title="${esc(x.time+' · '+x.name)}" ondragstart="event.dataTransfer.setData('post','${x.id}')" class="event recordCard tag s${statusOf(x)}" data-post="${esc(x.id)}" onclick="event.stopPropagation();details('${x.id}')">
 ${postControls(x)}<div class="row">${x.slides?`<img class="mini" draggable="false" src="${thumb(x,0,96)}">`:''}
 <div class="grow"><b>${esc(x.date?x.time:x.type)}</b><div class="cut">${esc(x.name)}</div></div></div>${checkboxes(x)}</div>`
 el.innerHTML=`<div class="row spread pageTitle"><div><small>${esc(profile.name)}</small><h1>${week?fmt(dateKey(start))+' – '+fmt(dateKey(shift(start,6))):fmt(dateKey(first),{month:'long',year:'numeric'})}</h1></div>
 <div class="row">${btn('chevron-left','','changeDate(-1)','','Geri')}${btn('','Bugün','changeDate(0)')}${btn('chevron-right','','changeDate(1)','','İleri')}<div class="segments">${btn('','Ay','week=false;go()',week?'':'chosen')}${btn('','Hafta','week=true;go()',week?'chosen':'')}${btn('columns-3','Kanban','kanban=true;go()')}</div>${btn('grid-3x3','Feed','feed()','outline')}${btn('plus','Planla','details()','primary')}</div></div>
 <div class="row calendarKey">${states.map((s,i)=>`<span class="tag s${i}">${s}</span>`).join('')}<small>${icon('check-check')} Paylaştığın platformları kartın altında işaretle.</small></div>
 <div class="calendar">${['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].map(t=>`<div>${t}</div>`).join('')}${Array.from({length:week?7:42},(_,i)=>{
 const d=shift(start,i),key=dateKey(d)
 return `<div class="day ${today()===key?'today':''} ${!week&&d.getMonth()!=first.getMonth()?'off':''}" style="${week?'min-height:390px':''}" onclick="details(null,'${key}')" ondragover="event.preventDefault()" ondrop="moveEvent(event,'${key}')"><strong>${d.getDate()}</strong>${list.filter(x=>x.date===key).map(event).join('')}</div>`
 }).join('')}</div>
 ${pending.length?`<div class="panel"><h3>Tarih bekleyenler</h3><div class="pending">${pending.map(event).join('')}</div></div>`:''}`
}
function feed(){
 const entries=db.posts.filter(x=>x.slides&&x.date).sort(ordered).reverse()
 modal('Feed önizlemesi',`<p>Planlanan tasarımlar · En yeni üstte</p><div class="grid" style="grid-template-columns:repeat(3,1fr);gap:3px">${entries.map(x=>`<img class="thumb" title="${esc(x.name)}" src="${thumb(x)}">`).join('')}</div>${entries.length?'':'<p>Bu görünümde henüz tarihli bir tasarım yok.</p>'}`)
}
function moveEvent(e,date){
 e.preventDefault()
 const x=findPost(e.dataTransfer.getData('post'))
 if(!x)return
 x.date=date;x.notified=false;x.status=2;finish()
}
let planDraft,planIntent=''
function details(id,date=today(),intent=''){
 planIntent=intent
 const x=findPost(id)||{...base(''),date,status:2,type:'Reels'}
 planDraft=x
 modal(intent==='share'?'Nerede paylaştın?':'İçerik planı',`
 <div class="planGrid"><div class="planCopy">
 ${!id&&!intent?planSources():''}
 <div class="row spread">${field('Başlık',`<input id="pname" value="${esc(x.name)}">`)}
 ${!project&&x.slides?btn('layers','Tasarıma git',`if(storePost())edit(findPost('${id}'))`,'outline'):''}</div>
 ${field('Açıklama',`<textarea id="caption" rows="6" placeholder="Paylaşım metnini yaz…">${esc(x.caption)}</textarea>`)}
 </div><div id="schedule"><h3>Yayın planı</h3><div class="fields">
 ${field('Tür',`<select id="ptype">${options([...new Set([...contentTypes,x.type])],x.type)}</select>`)}
 ${field('Durum',`<select id="pstate">${options(states.slice(0,3),states[x.status])}</select><span id="sharedStatus" hidden>Paylaşıldı</span>`)}
 ${field('Tarih',`${icon("calendar-days")}<input type="date" id="pdate" value="${esc(x.date)}" onchange="this.setCustomValidity('');$('#pstate').selectedIndex=this.value?2:0">`)}
 ${field('Saat',`${icon("clock")}<input type="time" id="ptime" value="${esc(x.time)}">`)}</div>
 <h3>Paylaştığım platformlar</h3>${intent==='share'?'<p>En az bir platform seç. Bu işlem yalnızca takvim kaydını günceller.</p>':''}${checkboxes(x,true)}</div></div>
 ${x.previousPlans?`<details class="archived"><summary>Önceki platform planları</summary>${x.previousPlans.map(s=>`<p><b>${esc(s.net)}</b> · ${esc(s.date||'Tarihsiz')} ${esc(s.time)} · ${esc(s.type)} · ${states[s.status]}<br>${esc(s.caption)}</p>`).join('')}</details>`:''}
 <div class="row spread planActions">${id?btn('trash','İçeriği sil',`removePost('${id}')`,'danger') :'<span></span>'}<div class="row">${btn('','Vazgeç','dialog.close()')}${btn('check','Kaydet','storePost()','primary')}</div></div>`)
 if(intent==='share'&&!x.date){
  $('#pdate').value=today()
  $('#pstate').selectedIndex=2
 }
 if(intent==='back'){
  dialog.querySelectorAll('.fullChecks input').forEach(n=>n.checked=false)
  $('.fullChecks').before(Object.assign(document.createElement('p'),{textContent:'Kaydettiğinde paylaşım işaretleri kaldırılacak. Tarih ve saat korunacak.'}))
 }
 syncStatus()
}
function syncStatus(){
 $('.fullChecks input')?.setCustomValidity('')
 const checked=!!$('.fullChecks input:checked')
 $('#pstate').hidden=checked
 $('#sharedStatus').hidden=!checked
}
function storePost(){
 if(!$('#pname').value.trim())return $('#pname').focus()
 const x=planDraft
 const shared=[...dialog.querySelectorAll('.fullChecks input:checked')].map(t=>t.value)
 if(planIntent==='share'&&!shared.length){const first=dialog.querySelector('.fullChecks input');if(first){first.setCustomValidity('Paylaştığın platformu seç.');first.reportValidity()}return}
 const date=$('#pdate').value,time=$('#ptime').value||'19:00',status=$('#pstate').selectedIndex
 if(status===2&&!date){$('#pdate').setCustomValidity('Plan için bir tarih seç.');$('#pdate').reportValidity();return}
 if(x.date!==date||x.time!==time||x.status!==status)x.notified=false
 Object.assign(x,{date,time,status,shared,name:$('#pname').value.trim(),caption:$('#caption').value,type:$('#ptype').value,updated:Date.now()})
 if(x.sourceIdea){x.sourceIdea.postId=x.id;delete x.sourceIdea}
 if(!findPost(x.id))db.posts.push(x)
 if(x.type==='Carousel'&&!x.slides)setup(x)
 if(project){$('.name').value=x.name;resetHistory()}
 if(date)focusDate=day(date)
 finish();return true
}

// An idea follows its original post across renames, scheduling and sharing.
const ideaPost=x=>x?.postId?findPost(x.postId):null
function ideaStage(x){
 const post=ideaPost(x)
 return !post?0:post.shared.length?2:1
}
function renderIdeas(section,title){
 const columns=[[],[],[]]
 db.ideas.forEach((x,i)=>columns[ideaStage(x)].push(i))
 function card(i){
  const x=db.ideas[i],post=ideaPost(x)
  const cover=post?.slides?thumb(post,0,160):images.get(x.photo)?.src
  return `<article class="recordCard ideaCard" draggable="true" data-idea="${i}" onclick="if(!event.target.closest('button,label,input'))idea(${i})">
   ${recordControls('ideas',i,x)}<span class="tag">${esc(x.tag||'Fikir')}</span>
   <h3>${esc(x.name)}</h3>
   ${post?`<button class="ideaPreview" onclick="fromIdea(${i})">${cover?`<img draggable="false" src="${cover}">`:icon('file-text')}<span>${esc(post.name)}<small>${esc(post.type)} · ${states[statusOf(post)]}</small></span></button>
   ${btn('calendar-days',post.date?fmt(post.date)+' · '+post.time:'Planla',`details(ideaPost(db.ideas[${i}]).id)`,'planLink')}
   ${post.shared.length?`<div class="row ideaNets">${post.shared.map(networkIcon).join('')}</div>`:btn('check-check','Paylaştım',`details(ideaPost(db.ideas[${i}]).id,today(),'share')`,'outline')}`:
   `${cover?`<img draggable="false" src="${cover}">`:''}<p>${esc(x.note||'')}</p>${btn('layers','Tasarıma dönüştür',`fromIdea(${i})`,'outline')}${btn('calendar-days','Planla',`details();pickPlan('i${i}')`,'planLink')}`}
  </article>`
 }
 section.innerHTML=title('Fikir kutusu',btn('plus','Fikir ekle','idea()','primary'))+
 `<div class="board ideaBoard">${['Fikirler','Hazırlandı','Paylaşıldı'].map((name,k)=>`<div>
 <div class="row spread laneTitle"><b>${icon(['lightbulb','layers','check-check'][k])}${name}</b><span>${columns[k].length}</span></div>
 ${columns[k].map(card).join('')||`<p class="laneHint">${['Yeni bir fikir ekle.','Tasarım oluşturmak için buraya bir fikir sürükle.','Platform seçmek için buraya bir tasarım sürükle.'][k]}</p>`}</div>`).join('')}</div>`
 let dragged
 const view=section.querySelector('.ideaBoard')
 view.ondragstart=e=>{
  const card=e.target.closest('[data-idea]')
  if(!card)return
  dragged=db.ideas[card.dataset.idea]
  e.dataTransfer.setData('text/plain',dragged.name)
  e.dataTransfer.effectAllowed='move'
 }
 view.ondragend=()=>{dragged=null;view.querySelectorAll('.over').forEach(n=>n.classList.remove('over'))}
 Array.from(view.children).forEach((lane,k)=>{
  lane.ondragover=e=>{if(dragged){e.preventDefault();lane.classList.add('over')}}
  lane.ondragleave=e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove('over')}
  lane.ondrop=e=>{
   e.preventDefault();lane.classList.remove('over')
   const i=db.ideas.indexOf(dragged),post=ideaPost(dragged)
   if(i<0||ideaStage(dragged)===k)return
   if(k===0)return unlinkIdea(i)
   if(!post&&k===1)return fromIdea(i)
   if(!post)return shareIdea(i)
   details(post.id,today(),k===2?'share':'back')
  }
 })
}
function shareIdea(i){
 const x=db.ideas[i]
 details(null,today(),'share')
 planDraft.name=$('#pname').value=x.name
 $('#caption').value=x.note||''
 $('#ptype').value='Carousel'
 planDraft.sourceIdea=x
}
function unlinkIdea(i){
 const x=db.ideas[i]
 modal('Fikirlere geri taşı',`<p>${esc(x.name)}</p><p>Tasarım ve takvim kaydı korunur. Yalnızca fikirle bağlantısı kaldırılır.</p>
 <div class="row spread">${btn('','Vazgeç','dialog.close()')}${btn('unlink','Bağlantıyı kaldır','', 'primary')}</div>`)
 dialog.querySelector('.primary').onclick=()=>{delete x.postId;finish()}
}
function linkIdea(i){
 const available=db.posts.filter(p=>p.slides&&!db.ideas.some(x=>x.postId===p.id))
 modal('Mevcut tasarıma bağla',`<p>${esc(db.ideas[i].name)}</p>`+(available.map((p,j)=>btn('layers',esc(p.name),`db.ideas[${i}].postId='${p.id}';finish()`,'full outline')).join('')||'<p>Bağlanabilecek tasarım yok.</p>'))
}
