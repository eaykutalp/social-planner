// Local navigation and search never leave the active profile.
function quickSearch(){
 modal('Hızlı erişim',`<input id="quick" type="search" placeholder="Sayfa, içerik, veya fikir ara…" oninput="quickResults()"><div id="matches"></div>`)
 quickResults()
 $('#quick').focus()
 dialog.onkeydown=e=>{
  if(!dialog.querySelector('#matches'))return
  const buttons=[...dialog.querySelectorAll('#matches button')]
  const i=buttons.indexOf(document.activeElement)
  if(e.key==='Enter'&&e.target.id==='quick'){e.preventDefault();buttons[0]?.click()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault()
   const n=i+(e.key==='ArrowDown'?1:-1)
   if(n<0)$('#quick').focus()
   else buttons[Math.min(n,buttons.length-1)]?.focus()
  }
 }
}
function quickResults(){
 const q=shelfFold($('#quick').value.trim())
 const entries=[
 ...pages.map((name,i)=>[name,'Sayfa',pageIcons[i],`go(${i})`]),
 ...db.posts.map((x,i)=>[x.name,states[statusOf(x)],'layers',`openPost(db.posts[${i}].id)`]),
 ...db.ideas.map((x,i)=>[x.name,'Fikir','lightbulb',`idea(${i})`])]
 $('#matches').innerHTML=entries.filter(([name])=>shelfFold(name).includes(q)).slice(0,35).map(([name,category,symbol,action])=>`<button onclick="dialog.close();${action}">${icon(symbol)}<span class="grow cut">${esc(name)}</span><small>${category}</small></button>`).join('')||'<p>Eşleşme bulunamadı.</p>'
 paint()
}
document.addEventListener('keydown',e=>{
 if(!db||busy||project||dialog.open||!(e.metaKey||e.ctrlKey))return
 if(e.key.toLowerCase()==='k'){e.preventDefault();quickSearch()}
})
function studioList(section,posts,title){
 const designs=posts.filter(x=>x.slides)
 section.innerHTML=title('İçerik Stüdyosu','<div class="row">'+(db.ideas.some(x=>!ideaPost(x))?btn('lightbulb','Fikirden oluştur','chooseStudioIdea()','outline'):'')+(designs.length?btn('list-checks','Seç','selectDesigns(true)','outline pickDesigns'):'')+btn('plus','Yeni içerik','openResize(true)','primary')+'</div>')+
 (designs.length?`<div class="designFilters row"><div>${icon('search')}<input type="search" placeholder="Tasarım ara" aria-label="Tasarım ara"></div><select aria-label="Durum">${options(['Tüm durumlar',...states],'')}</select><select aria-label="Sıralama"><option>Son düzenlenen</option><option>Başlık A–Z</option></select></div>`:'')+
 selectionMarkup()+
 '<div id="designResults">' +renderCards(designs)+'</div>'
 if(!designs.length)return
 const [query,state,order]=section.querySelectorAll('.designFilters input,.designFilters select')
 query.oninput=state.onchange=order.onchange=()=>{
  const result=designs.filter(x=>(!state.selectedIndex||state.selectedIndex===statusOf(x)+1)&&shelfFold(x.name).includes(shelfFold(query.value.trim())))
  if(order.selectedIndex)result.sort((a,b)=>a.name.localeCompare(b.name,'tr'))
  $('#designResults').innerHTML=result.length?renderCards(result):'<p>Bu filtrelere uygun tasarım yok.</p>'
  selectionCount();paint()
 }
}
function weekRibbon(start,list){
 return `<div class="ribbon">${Array.from({length:7},(_,i)=>{
  const d=shift(start,i),key=dateKey(d),n=list.filter(x=>x.date===key).length
  return `<button title="${fmt(key)} · ${n} içerik · Günü aç" ${key===today()?'aria-current="date"':''} onclick="dayAgenda('${key}')">${['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'][i]}<b>${d.getDate()}</b><span>${'•'.repeat(Math.min(n,3))}</span></button>`
 }).join('')}</div>`
}
function dayAgenda(key){
 const list=db.posts.filter(x=>x.date===key).sort(ordered)
 modal(fmt(key,{weekday:'long',day:'numeric',month:'long'}),`<div class="agenda">${list.map(x=>`<button onclick="details('${x.id}')">${esc(x.time)}<span class="grow cut">${esc(x.name)}</span>${stateTag(x)}</button>`).join('')||'<p>Bu gün için henüz plan yok.</p>'}</div>${btn('plus','İçerik planla',`details(null,'${key}')`,'primary full')}`)
}

function activateCard(card){
 if(card.closest('.selecting'))card.querySelector('input').click()
 else openPost(card.dataset.post)
}
function cardActions(trigger){
 const card=trigger.closest('[data-post]'),x=findPost(card.dataset.post)
 if(!x||busy)return
 const actions=[
  ...(x.slides?[['pencil','Düzenle',()=>edit(x)]]:[]),
  ['text-cursor-input','Yeniden adlandır',()=>renameDesign(x)],
  ['copy','Çoğalt',()=>duplicateDesign(x)],
  ['calendar-days',x.date?'Planı düzenle':'Takvime ekle',()=>{
   details(x.id)
   if(!x.date){$('#pdate').value=today();$('#pstate').selectedIndex=2}
  }],
  ...(x.date?[['calendar-minus','Takvimden kaldır',()=>unscheduleCards([x])]]:[]),
  ...(x.slides?[['download','Dışa aktar',()=>{edit(x);exportMenu()}]]:[]),
  ['trash-2','Sil',()=>deleteDesigns([x])]
 ]
 showActions(trigger,actions,()=>findPost(x.id)===x)
}
function showActions(trigger,actions,valid){
 const menu=document.createElement('div')
 menu.className='cardActions';menu.setAttribute('role','menu')
 const close=()=>{
  trigger.setAttribute('aria-expanded','false')
  menu.remove()
  document.removeEventListener('pointerdown',outside,true)
  document.removeEventListener('focusin',outside,true)
  window.removeEventListener('resize',close)
  viewport.removeEventListener('scroll',scroll)
 }
 const outside=e=>{if(!menu.contains(e.target)&&!trigger.contains(e.target))close()}
 const viewport=trigger.closest('.page'),initialScroll=viewport.scrollTop
 const scroll=()=>{if(Math.abs(viewport.scrollTop-initialScroll)>3)close()}
 if(trigger.getAttribute('aria-expanded')==='true'){document.querySelector('.cardActions')?.dismiss();return}
 document.querySelector('.cardActions')?.dismiss()
 menu.dismiss=close
 for(const [symbol,label,run] of actions){
  const b=document.createElement('button')
  b.setAttribute('role','menuitem')
  b.innerHTML=icon(symbol)+label
  b.onclick=()=>{close();trigger.focus({preventScroll:true});if(valid()&&!busy)run()}
  menu.append(b)
 }
 menu.onkeydown=e=>{
  const keys=['ArrowDown','ArrowUp','Home','End','Escape']
  if(!keys.includes(e.key))return
  e.preventDefault()
  if(e.key==='Escape'){close();trigger.focus({preventScroll:true});return}
  const i=[...menu.children].indexOf(e.target),n=menu.children.length
  menu.children[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowUp'?-1:1)+n)%n].focus()
 }
 main.append(menu);paint()
 const rect=trigger.getBoundingClientRect()
 menu.style.left=Math.max(8,rect.right-menu.offsetWidth)+'px'
 menu.style.top=Math.max(8,rect.bottom+menu.offsetHeight+12<innerHeight?rect.bottom+6:rect.top-menu.offsetHeight-6)+'px'
 trigger.setAttribute('aria-expanded','true')
 menu.firstChild.focus({preventScroll:true})
 document.addEventListener('pointerdown',outside,true)
 document.addEventListener('focusin',outside,true)
 window.addEventListener('resize',close)
 viewport.addEventListener('scroll',scroll)
}
function renameDesign(x){
 modal('Yeniden adlandır',`<form id="renameDesign">${field('İçerik adı',`<input required maxlength="160" value="${esc(x.name)}">`)}<div class="row spread"><button type="button" onclick="dialog.close()">Vazgeç</button><button class="primary">Kaydet</button></div></form>`)
 const input=$('#renameDesign input')
 input.select()
 $('#renameDesign').onsubmit=e=>{
  e.preventDefault()
  if(!input.value.trim())return input.focus()
  x.name=input.value.trim();x.updated=Date.now();finish()
 }
}
function duplicateDesign(x){
 const stem=x.name+' · Kopya'
 let name=stem
 for(let n=2;db.posts.some(v=>v.name===name);n++)name=stem+' '+n
 const draft={...copy(x),...base(name),caption:x.caption||'',type:x.type}
 delete draft.previousPlans;delete draft.notified;delete draft.plans
 db.posts.unshift(draft);finish();toast('Kopya taslak olarak kaydedildi.')
}
function selectionMarkup(){return `<div id="selectionBar" hidden><b aria-live="polite"></b>${btn('','Tümünü seç','toggleDesigns()','pickAll')}<span class="grow"></span>${btn('','Vazgeç','selectDesigns(false)')}${btn('trash-2','Seçilenleri sil','deleteChosenRecords()','deleteChosen')}</div>`}
function selectDesigns(enabled){
 $('section').classList.toggle('selecting',enabled)
 $('#selectionBar').hidden=!enabled
 $('.pickDesigns').hidden=enabled
 for(const box of document.querySelectorAll('section .cardTick input'))box.checked=false
 selectionCount()
}
function chosenDesigns(){
 return [...document.querySelectorAll('section .cardTick input:checked')].map(b=>findPost(b.closest('[data-post]').dataset.post)).filter(Boolean)
}
function selectionCount(){
 if(!$('#selectionBar'))return
 const count=document.querySelectorAll('section .cardTick input:checked').length,total=document.querySelectorAll('section .cardTick input').length
 $('#selectionBar b').textContent=count+' seçildi'
 $('#selectionBar .deleteChosen').disabled=!count
 if($('.unplanMany'))$('.unplanMany').disabled=!chosenDesigns().some(x=>x?.date)
 if($('.pickDesigns'))$('.pickDesigns').disabled=!total
 $('.pickAll').disabled=!total
 $('.pickAll').textContent=count&&count===total?'Seçimi temizle':'Tümünü seç'
}
function toggleDesigns(){
 const boxes=document.querySelectorAll('section .cardTick input'),checked=document.querySelectorAll('section .cardTick input:checked').length!==boxes.length
 for(const b of boxes)b.checked=checked
 selectionCount()
}
function deleteDesigns(rows){
 if(!rows.length)return
 const owner=db,ids=new Set(rows.map(r=>r.id))
 modal(rows.length===1?'İçerik silinsin mi?':rows.length+' içerik silinsin mi?',`
 <div class="deleteList">${rows.map(x=>`<div class="row">${x.slides?`<img src="${thumb(x,0,72)}">`:icon("calendar-days")}<b class="cut grow">${esc(x.name)}</b>${stateTag(x)}</div>`).join('')}</div>
 <p>Tasarımlar, takvim kayıtları ve paylaşım bilgileri silinecek. Bu işlem geri alınamaz.</p>
 <div class="row spread"><button autofocus onclick="dialog.close()">Vazgeç</button><button class="deleteChosen" id="confirmDelete">${icon('trash-2')} ${rows.length===1?'Sil':rows.length+' içeriği sil'}</button></div>`)
 $('#confirmDelete').onclick=async()=>{
  if(owner!==db||busy||rows.some(x=>findPost(x.id)!==x))return dialog.close()
  db.posts=db.posts.filter(x=>!ids.has(x.id))
  dialog.close();go()
  await save()
  if(!failed)toast(rows.length+' içerik silindi.')
 }
}

function postControls(x,multi=true){
 return `<button class="cardMore" aria-label="${esc(x.name)} işlemleri" aria-haspopup="menu" onclick="event.stopPropagation();cardActions(this)">${icon('ellipsis')}</button>${multi?recordTick(x):''}`
}
function recordTick(x){
 return `<label class="cardTick" onclick="event.stopPropagation()"><input type="checkbox" aria-label="${esc(x.name)} seç" onchange="selectionCount()"></label>`
}
function recordControls(key,i,x){
 const special=x.avatar||x.kind==='Font'
 if(special)return btn('pencil','',x.avatar?'profileForm(workspace.profiles.indexOf(profile))':'fontManager()','shelfEdit','Düzenle')
 return `<button class="cardMore" aria-label="${esc(x.name)} işlemleri" aria-haspopup="menu" onclick="event.stopPropagation();recordActions(this,'${key}',${i})">${icon('ellipsis')}</button>
 <label class="cardTick" onclick="event.stopPropagation()"><input type="checkbox" data-collection="${key}" data-index="${i}" aria-label="${esc(x.name)} seç" onchange="selectionCount()"></label>`
}
function recordActions(trigger,key,i){
 const owner=db,x=db[key][i]
 if(!x||busy)return
 const actions=[
  ['pencil','Düzenle',()=>key==='ideas'?idea(i):openShelfForm(key==='swipes',i)],
  ['text-cursor-input','Yeniden adlandır',()=>renameDesign(x)],
  ['copy','Çoğalt',()=>{
   const clone=copy(x)
   if(clone.id)clone.id=uid()
   if(key==='ideas')delete clone.postId
   const stem=x.name+' · Kopya'
   clone.name=stem
   for(let n=2;db[key].some(r=>r.name===clone.name);n++)clone.name=stem+' '+n
   db[key].unshift(clone);finish()
  }]
 ]
 if(key==='ideas'){
  actions.push(['layers',ideaPost(x)?'Tasarıma git':'Tasarıma dönüştür',()=>fromIdea(i)])
  if(ideaPost(x))actions.push(['unlink','Fikirlere geri taşı',()=>unlinkIdea(i)])
  else actions.push(['link','Mevcut tasarıma bağla',()=>linkIdea(i)])
 }
 if(key==='swipes')actions.push(
  ['star',x.favorite?'Favorilerden çıkar':'Favorilere ekle',()=>{x.favorite=!x.favorite;save();filterShelf()}],
  ['lightbulb','Fikre ekle',()=>useSwipe(i,false)],
  ['layers','Tasarıma dönüştür',()=>useSwipe(i,true)])
 if(key==='snippets'||x.value||x.color||x.note)actions.push(['clipboard',x.color?'Renk kodunu kopyala':'Metni kopyala',async()=>{await call('copyText',x.value||x.color||x.note);toast('Kopyalandı.')}])
 actions.push(['trash-2','Sil',()=>deleteRecords(key,[x])])
 showActions(trigger,actions,()=>db===owner&&db[key][i]===x)
}
function installSelection(section){
 const title=section.querySelector('.pageTitle')
 if(!title||!section.querySelector('.cardTick'))return
 const button=btn('list-checks','Seç','selectDesigns(true)','outline pickDesigns')
 const target=section.querySelector('.calendarKey')||title.lastElementChild
 if(target===title.lastElementChild&&target.tagName==='BUTTON'){
  const wrap=document.createElement('div')
  wrap.className='row';target.replaceWith(wrap);wrap.append(target)
  wrap.insertAdjacentHTML('afterbegin',button)
 }else target.insertAdjacentHTML('afterbegin',button)
 const before=section.querySelector('.calendar,.board,#shelfResults,#texts,.grid')
 before.insertAdjacentHTML('beforebegin',selectionMarkup())
 if(page===1)$('#selectionBar .deleteChosen').insertAdjacentHTML('beforebegin',btn('calendar-minus','Takvimden kaldır','unscheduleCards(chosenDesigns())','outline unplanMany'))
 section.addEventListener('click',e=>{
  if(!section.classList.contains('selecting')||e.target.closest('.cardTick'))return
  const card=e.target.closest('.recordCard')
  if(!card)return
  e.preventDefault();e.stopPropagation()
  card.querySelector('.cardTick input')?.click()
 },true)
 section.addEventListener('dragstart',e=>{if(section.classList.contains('selecting'))e.preventDefault()},true)
 selectionCount()
}
function deleteChosenRecords(){
 const checked=[...document.querySelectorAll('section .cardTick input:checked')]
 if(!checked.length)return
 const key=checked[0].dataset.collection
 if(!key)return deleteDesigns(chosenDesigns())
 deleteRecords(key,checked.map(b=>db[key][Number(b.dataset.index)]))
}
function deleteRecords(key,rows){
 const owner=db,selectedRows=new Set(rows)
 if(!rows.length||rows.some(r=>!db[key]?.includes(r)))return
 const noun={swipes:'referans',ideas:'fikir',assets:'marka öğesi',snippets:'metin'}[key]
 modal(rows.length+' '+noun+' silinsin mi?',`<div class="deleteList">${rows.map(x=>`<div class="row">${icon('trash-2')}<b class="cut grow">${esc(x.name)}</b><small>${esc(x.kind||x.tag||x.collection)}</small></div>`).join('')}</div>
 <p>Bu işlem geri alınamaz. Mevcut tasarımlar ve medya dosyaları korunur.</p>
 <div class="row spread"><button autofocus onclick="dialog.close()">Vazgeç</button><button class="deleteChosen" id="confirmDelete">${icon('trash-2')} Sil</button></div>`)
 $('#confirmDelete').onclick=async()=>{
  if(owner!==db||busy||rows.some(r=>!db[key]?.includes(r)))return dialog.close()
  db[key]=db[key].filter(r=>!selectedRows.has(r))
  dialog.close();go();await save()
  if(!failed)toast(rows.length+' '+noun+' silindi.')
 }
}
function unscheduleCards(rows){
 const owner=db,dated=rows.filter(x=>x.date)
 if(!dated.length)return
 modal('Takvimden kaldırılsın mı?',`<div class="deleteList">${dated.map(x=>`<div class="row"><b class="grow cut">${esc(x.name)}</b><small>${fmt(x.date)}</small></div>`).join('')}</div><p>Plan tarihleri ve hatırlatmalar kaldırılır. İçerikler ve paylaşım işaretleri korunur.</p><div class="row spread"><button autofocus onclick="dialog.close()">Vazgeç</button><button class="primary" id="confirmUnplan">Takvimden kaldır</button></div>`)
 $('#confirmUnplan').onclick=async()=>{
  if(owner!==db||busy||dated.some(x=>findPost(x.id)!==x))return dialog.close()
  dated.forEach(x=>Object.assign(x,{date:'',notified:false,status:0,updated:Date.now()}))
  dialog.close();go();await save()
  if(!failed)toast(dated.length+' içerik takvimden kaldırıldı.')
 }
}
