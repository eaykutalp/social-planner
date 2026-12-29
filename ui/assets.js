
// All file references point at the current profile's media collection.
const shelfKinds=['Logo','Görsel','Filigran','İmza','Metin','Renk']
const shelfIsImage=kind=>shelfKinds.slice(0,3).includes(kind)
const shelfIsText=kind=>kind==='İmza'||kind==='Metin'
const shelfColor=color=>/^#[a-f0-9]{6}$/i.test(color)?color:'#163e31'
const shelfImage=file=>images.get(file)?.src||''
const shelfImages=files=>[...files].filter(f=>f.type.startsWith('image/'))
const shelfTags=value=>[...new Set(value.split(',').map(t=>t.trim().replace(/^#/,'')).filter(Boolean))]
const shelfFold=value=>value.toLocaleLowerCase('tr-TR').replaceAll('ı','i')
let shelfDraft=null
function resetAssets(){
 clearShelfDraft()
}
function clearShelfDraft(){
 if(shelfDraft?.preview)URL.revokeObjectURL(shelfDraft.preview)
 shelfDraft=null
}
function shelfItems(swipe=false){
 if(swipe)return db.swipes||[]
 const list=[...(db.assets||[])]
 for(const f of db.fonts||[])if(profileFaces.has(f.file))list.push({id:'font-'+f.file,name:f.family,kind:'Font',font:f.family})
 if(profile.avatar?.startsWith('data:image/png;base64,')){
  list.unshift({id:'profile',kind:'Logo',name:'Profil logosu',avatar:true})
 }
 return list
}
function shelfVisual(entry){
 const src=entry.avatar?profile.avatar:shelfImage(entry.file)
 if(src)return `<div class="shelfVisual ${entry.kind?'shelfCheck':'shelfShot'}"><img draggable="false" src="${esc(src)}" alt=""></div>`
 if(entry.kind==='Renk')return `<div class="shelfVisual" style="background:${shelfColor(entry.color)}"><code>${shelfColor(entry.color).toUpperCase()}</code></div>`
 if(shelfIsText(entry.kind)||entry.kind==='Font'){
  const font=esc(encodeURIComponent(entry.font||'Helvetica Neue'))
  return `<div class="shelfVisual shelfCopy"><span data-font="${font}">${entry.kind==='Font'?'Aa':esc(entry.value)}</span></div>`
 }
 return `<div class="shelfVisual shelfNote">${icon(entry.link?'link':'notebook-pen')}<span>${esc(entry.note||entry.link||(entry.file?'Görsel bulunamadı':entry.name))}</span></div>`
}
function renderSwipe(el){renderShelf(el,true)}
function renderAssets(el){renderShelf(el,false)}
function renderAssetLibrary(lib){renderShelf(lib,false,true)}
function renderShelf(el,swipe,studio=false){
 const add=btn('plus',swipe?'Referans ekle':'Öğe ekle',`openShelfForm(${swipe})`,'primary')
 const fontButton=!swipe?fontManagerButton():''
 const title=swipe?'Swipe File':'Brand Assets'
 const desc=swipe?'İlham veren örnekleri görsel, bağlantı ve notlarla sakla.':'Logolarını, renklerini ve sık kullandığın imzaları İçerik Stüdyosu’na sürükle.'
 const headings=studio?
  `<h3>Brand Assets</h3><div class="row shelfTools">${avatar(profile,25)}<span class="cut">${esc(profile.name)}</span></div><p>Tuvale sürükle veya eklemek için tıkla.</p><div class="shelfCommands">${add}${fontButton}</div>`:
  `<div class="row spread pageTitle"><div><small>${esc(profile.name)}</small><h1>${title}</h1></div><div class="row">${fontButton}${add}</div></div><p class="shelfDesc">${desc}</p>`
 const filters=swipe?[...new Set(shelfItems(true).flatMap(r=>r.tags||[]))]:[...shelfKinds,'Font']
 el.innerHTML=`<div class="shelf ${studio?'shelfStudio':''}" data-collection="${swipe?'swipe':'assets'}">
  ${headings}
  <div class="shelfControls"><div>${icon('search')}<input type="search" id="shelfSearch" placeholder="${swipe?'Başlık, etiket, not veya bağlantı ara':'Öğe ara'}" aria-label="Ara" oninput="filterShelf()"></div>
  <select id="shelfFilter" onchange="filterShelf()" aria-label="${swipe?'Etiket':'Tür'}"><option value="">${swipe?'Tüm etiketler':'Tüm öğeler'}</option>${filters.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select></div>
  ${swipe?`<div class="row swipeFilters"><select id="collection" onchange="filterShelf()"><option value="">Tüm koleksiyonlar</option>${options([...new Set(shelfItems(true).map(r=>r.collection).filter(Boolean))],'')}</select><select id="tone" onchange="filterShelf()"><option value="">Tüm renkler</option>${options(tones,'')}</select><button class="outline" id="onlyFav" aria-pressed="false" onclick="this.setAttribute('aria-pressed',this.getAttribute('aria-pressed')!=='true');filterShelf()">${icon('star')} Favoriler</button></div>`:''}
  <div id="shelfResults"></div></div>`
 const wrapper=el.querySelector('.shelf')
 wrapper.ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();wrapper.classList.add('shelfOver')}}
 wrapper.ondragleave=e=>{if(!wrapper.contains(e.relatedTarget))wrapper.classList.remove('shelfOver')}
 wrapper.ondrop=e=>{
  e.preventDefault();wrapper.classList.remove('shelfOver')
  const files=shelfImages(e.dataTransfer.files)
  if(files.length)openShelfForm(swipe,-1,files)
 }
 filterShelf()
}
function filterShelf(){
 const wrapper=$('.shelf'),results=$('#shelfResults')
 if(!wrapper||!results)return
 const studio=wrapper.classList.contains('shelfStudio'),swipe=wrapper.dataset.collection==='swipe'
 const q=shelfFold($('#shelfSearch').value.trim()),type=$('#shelfFilter').value,source=shelfItems(swipe)
 const cards=source.map((r,i)=>{
  if(swipe&&($('#collection').value&&r.collection!==$('#collection').value||$('#tone').value&&r.tone!==$('#tone').value||$('#onlyFav').getAttribute('aria-pressed')==='true'&&!r.favorite))return ''
  const tags=r.tags||[]
  if(type&&!(swipe?tags.includes(type):r.kind===type))return ''
  if(!shelfFold([r.name,r.kind,r.note,r.link,r.color,r.value,...tags].join(' ')).includes(q))return ''
  const label=`<span class="cut shelfName">${esc(r.name)}</span>`
  if(studio)return `<div class="shelfTile"><button class="shelfPick" draggable="true" data-brand="${esc(r.id)}" title="${esc(r.name)}" ondragstart="event.dataTransfer.setData('brand',this.dataset.brand)" onclick="insertBrand(this.dataset.brand)">${shelfVisual(r)}${label}</button>${!r.avatar&&r.kind!=='Font'?btn('pencil','',`openShelfForm(false,${i})`,'shelfEdit','Düzenle'):''}</div>`
  const edit=r.kind==='Font'?'fontManager()':r.avatar?'profileForm(workspace.profiles.indexOf(profile))':`openShelfForm(${swipe},${i})`
  const detail=swipe?`<div class="shelfSnippet">${esc(r.note||r.link||'')}</div><div class="shelfTags">${tags.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:`<small>${esc(r.kind)}</small>`
  const tools=swipe?`<div class="shelfActions">${btn('star','',`db.swipes[${i}].favorite=!db.swipes[${i}].favorite;save();filterShelf()`,r.favorite?'starred':'','Favori')}${btn('lightbulb','Fikre ekle',`useSwipe(${i},false)`)}${btn('layers','Carousel',`useSwipe(${i},true)`)}</div>`:''
  return `<article class="shelfCard recordCard"><button class="shelfPick" onclick="${swipe?`swipeDetail(${i})`:edit}">${shelfVisual(r)}${label}${detail}</button>${recordControls(swipe?'swipes':'assets',i,r)}${tools}</article>`
 }).join('')
 if(cards){
  results.innerHTML=`<div class="shelfGrid">${cards}</div>`
  for(const node of results.querySelectorAll('[data-font]'))node.style.fontFamily=decodeURIComponent(node.dataset.font)
 }else if(source.length){
  results.innerHTML='<p class="shelfNoMatch">Eşleşme bulunamadı.</p>'
 }else{
  results.innerHTML=`<button class="shelfBlank" onclick="openShelfForm(${swipe})">${icon(swipe?'bookmark-plus':'image-plus')}<strong>${swipe?'İlk referansını ekle':'İlk marka öğeni ekle'}</strong><span>Görseli buraya bırak, ⌘V ile yapıştır veya dosya seç.</span></button>`
 }
 if(!studio)selectionCount()
 paint()
}
function swipeDetail(index){
 const r=db.swipes[index],src=shelfImage(r.file)
 modal(r.name,`<div class="swipeDetail">${src?`<img src="${esc(src)}" alt="">`:''}
 <div class="shelfTags">${(r.tags||[]).map(t=>`<span>${esc(t)}</span>`).join('')}</div>
 <p>${esc(r.note)}</p>${r.link?field('Kaynak bağlantısı',`<input readonly value="${esc(r.link)}" onclick="this.select()">`):''}
 <div class="row spread">${btn('pencil','Düzenle',`openShelfForm(true,${index})`)}${btn('lightbulb','Fikre ekle',`useSwipe(${index},false)`,'outline')}${btn('layers','Carousel',`useSwipe(${index},true)`,'primary')}</div></div>`)
}
function useSwipe(index,design){
 const r=db.swipes[index]
 dialog.close()
 if(design){
  createPost(r.name)
  project.swipeId=r.id
  if(r.file&&images.has(r.file)){addSlide(12);insert(4,db.media.indexOf(r.file),W/2,H/2);jump(0)}
  save();toast('Referanstan yeni bir carousel oluşturuldu.')
 }else{
  db.ideas.unshift({name:r.name,note:[r.note,r.link].filter(Boolean).join('\n'),tag:r.tags?.[0]||'Swipe File',photo:r.file})
  save();toast('Fikir kutusuna eklendi.')
 }
}


function openShelfForm(swipe,index=-1,files=[]){
 if(busy)return
 clearShelfDraft()
 const existing=shelfItems(swipe)[index]||{}
 const kind=existing.kind||'Logo'
 shelfDraft={owner:db,swipe,existing,files:[],remove:false}
 modal((existing.id?'Düzenle':swipe?'Referans ekle':'Marka öğesi ekle'),`<form id="shelfForm" onsubmit="event.preventDefault();storeShelfEntry()">
 ${!swipe?field('Tür',`<select id="shelfKind" onchange="showShelfFields()">${options(shelfKinds,kind)}</select>`):''}
 <div id="shelfImageFields"><input hidden id="shelfFile" type="file" accept="image/*" ${existing.id?'':'multiple'} onchange="stageShelfFiles(this.files)">
 <button class="shelfDrop" id="shelfDrop" type="button" onclick="$('#shelfFile').click()"></button>
 <button hidden type="button" id="shelfClear" onclick="clearShelfImage()">Görseli kaldır</button>
 ${db.media.length?`<select id="shelfExisting" aria-label="Medyadan seç" onchange="pickShelfMedia()"><option value="">Medya arşivinden seç…</option>${db.media.map((id,i)=>`<option value="${i}">${esc(db.mediaNames?.[id]||'Görsel '+(i+1))}</option>`).join('')}</select>`:''}</div>
 ${field('Ad',`<input id="shelfName" maxlength="140" value="${esc(existing.name)}" placeholder="${swipe?'Örn. Dönüşüm odaklı kapak':'Örn. Ana logo'}">`)}
 ${swipe?field('Kaynak bağlantısı',`<input type="text" id="shelfLink" placeholder="https://…" value="${esc(existing.link)}">`)+field('Not',`<textarea id="shelfNotes" placeholder="Bu fikirde neyi beğendin?">${esc(existing.note)}</textarea>`):
 `<div id="shelfTextFields">${field('İçerik',`<textarea id="shelfValue" maxlength="500" placeholder="Kısa bir metin veya imza">${esc(existing.value)}</textarea>`)}${field('Yazı karakteri',fontSelect(existing.font||db.kit.font,''))}</div>
 <div id="shelfColorFields">${field('Renk',`<div class="row"><input id="shelfColor" type="color" value="${shelfColor(existing.color||db.kit.colors[2])}" oninput="$('#shelfHex').value=this.value"><input id="shelfHex" maxlength="7" value="${shelfColor(existing.color||db.kit.colors[2])}" oninput="if(/^#[a-f0-9]{6}$/i.test(this.value))$('#shelfColor').value=this.value"></div>`)}</div>`}
 ${swipe?`<div class="row">${field('Koleksiyon',`<input id="refGroup" value="${esc(existing.collection)}"><span class="groupChoices">${[...new Set(shelfItems(true).map(r=>r.collection).filter(Boolean))].map(name=>`<button type="button" onclick="$('#refGroup').value=this.textContent">${esc(name)}</button>`).join('')}</span>`)}${field('Baskın renk',`<select id="refTone"><option value="">Seçilmedi</option>${options(tones,existing.tone)}</select>`)}</div>`:''}
 ${field('Etiketler',`<input id="shelfTags" placeholder="Google Ads, SEO" value="${esc((existing.tags||[]).join(', '))}">`)}
 <small id="shelfMessage" role="status"></small>
 <div class="row spread">${existing.id?'<button type="button" class="danger" onclick="confirmShelfRemoval()">Kaldır</button>':'<span></span>'}<button class="primary" id="shelfSubmit">Kaydet</button></div></form>`)
 const form=$('#shelfForm')
 form.ondragover=e=>e.preventDefault()
 form.ondrop=e=>{e.preventDefault();stageShelfFiles(e.dataTransfer.files)}
 if(files.length)stageShelfFiles(files);else showShelfFields()
 if(!files.length)$('#shelfName').focus()
}
function showShelfFields(){
 const d=shelfDraft,kind=$('#shelfKind')?.value
 $('#shelfImageFields').hidden=!d.swipe&&!shelfIsImage(kind)
 if(!d.swipe){
  $('#shelfTextFields').hidden=!shelfIsText(kind)
  $('#shelfColorFields').hidden=kind!=='Renk'
  if(kind==='İmza'&&!$('#shelfValue').value)$('#shelfValue').value=profile.name
 }
 const src=d.preview||shelfImage(d.file||(d.remove?'':d.existing.file))
 const count=d.files.length
 $('#shelfDrop').innerHTML=src?`<img alt="" src="${esc(src)}"><span>${count>1?count+' görsel · Dosya adları kullanılır':'Görseli değiştir'}</span>`:`${icon('image-plus')}<span>Görsel seç, sürükle veya ⌘V ile yapıştır</span>`
 $('#shelfClear').hidden=!src
 $('#shelfName').disabled=count>1&&!$('#shelfImageFields').hidden
 $('#shelfMessage').textContent=kind==='Renk'?'Rengi seçili metne, şekle veya sayfa zeminine uygula.':d.swipe?'Bir görsel, bağlantı veya not ekleyebilirsin.':'Yalnızca bu profilin marka kütüphanesinde görünür.'
 paint()
}
function clearShelfImage(){
 const d=shelfDraft
 if(d.preview)URL.revokeObjectURL(d.preview)
 Object.assign(d,{files:[],preview:null,file:null,remove:true})
 $('#shelfFile').value=''
 if($('#shelfExisting'))$('#shelfExisting').value=''
 showShelfFields()
}
function pickShelfMedia(){
 const field=$('#shelfExisting'),value=field.value
 clearShelfImage();field.value=value
 if(value!=='')shelfDraft.file=db.media[+value]
 showShelfFields()
}
function stageShelfFiles(files){
 const incoming=shelfImages(files)
 if(!incoming.length)return
 const d=shelfDraft
 clearShelfImage()
 d.files=d.existing.id?incoming.slice(0,1):incoming
 d.preview=URL.createObjectURL(incoming[0])
 if(!$('#shelfName').value)$('#shelfName').value=incoming[0].name.replace(/\.[^.]+$/,'')
 if(!d.swipe&&!shelfIsImage($('#shelfKind').value))$('#shelfKind').value='Görsel'
 showShelfFields()
}
function confirmShelfRemoval(){
 const {swipe,existing}=shelfDraft
 modal('Kütüphaneden kaldırılsın mı?',`<p>${esc(existing.name)} kaldırılacak. Kayıtlı tasarımlar ve medya korunur.</p><div class="row spread">${btn('','Vazgeç','dialog.close()')}${btn('trash-2','Kaldır','removeShelfEntry()','danger')}</div>`)
}
function removeShelfEntry(){
 const d=shelfDraft
 if(busy||!d||d.owner!==db)return
 const key=d.swipe?'swipes':'assets'
 db[key]=db[key].filter(r=>r.id!==d.existing.id)
 closeShelfForm()
}
function closeShelfForm(){
 const swipe=shelfDraft.swipe
 clearShelfDraft();dialog.close();save()
 if(project){library(6);return}
 if(page===4&&!swipe)go()
}
async function storeShelfEntry(){
 const d=shelfDraft
 if(busy||!d||d.owner!==db)return
 const {swipe,existing}=d
 const name=$('#shelfName').value.trim(),tags=shelfTags($('#shelfTags').value)
 const kind=$('#shelfKind')?.value
 const r={name,tags}
 const file=d.file||(d.remove?null:existing.file)
 const files=(swipe||shelfIsImage(kind))?d.files:[]
 const warn=msg=>{const m=$('#shelfMessage');if(m){m.classList.add('warn');m.textContent=msg}}
 if(swipe){
  Object.assign(r,{favorite:!!existing.favorite,collection:$('#refGroup').value.trim(),tone:$('#refTone').value})
  r.note=$('#shelfNotes').value.trim()
  r.link=$('#shelfLink').value.trim()
  if(r.link){
   try{
    const url=new URL(/^https?:\/\//i.test(r.link)?r.link:'https://'+r.link)
    if(!['http:','https:'].includes(url.protocol))throw Error()
    r.link=url.href
    if(!r.name)r.name=url.hostname
   }catch{return warn('Geçerli bir web bağlantısı gir.')}
  }
  if(!r.name)r.name=r.note.split('\n')[0].slice(0,80)
  if(!r.note&&!r.link&&!files.length&&!file&&!name)return warn('Bir başlık, görsel, bağlantı veya not gir.')
 }else{
  r.kind=kind
  if(shelfIsImage(kind)&&!files.length&&!file)return warn('Önce bir görsel seç.')
  if(shelfIsText(kind)){
   r.value=$('#shelfValue').value.trim()
   r.font=$('#shelfTextFields select').value
   if(!r.value)return warn('Bir metin gir.')
   if(!r.name)r.name=r.value.split('\n')[0].slice(0,60)
  }
  if(kind==='Renk'){
   const color=$('#shelfHex').value
   if(!/^#[0-9a-f]{6}$/i.test(color))return warn('Renk kodu #163E31 biçiminde olmalı.')
   r.color=color
   if(!r.name)r.name=color
  }
 }
 if(!r.name)r.name=kind||'Referans'
 busy=true
 const form=$('#shelfForm')
 form.inert=true;$('#shelfSubmit').textContent='Kaydediliyor…'
 const key=swipe?'swipes':'assets'
 try{
  const rows=[]
  for(const f of files.length?files:[null]){
   const row={...r,id:existing.id||uid()}
   if(files.length>1)row.name=f.name.replace(/\.[^.]+$/,'')||r.name
   if(f){
    row.file=await importFile(f)
    ;(db.mediaNames??={})[row.file]=f.name
   }else if((swipe||shelfIsImage(kind))&&file)row.file=file
   rows.push(row)
  }
  const collection=db[key]??=[]
  if(existing.id)collection.splice(collection.indexOf(existing),1,...rows)
  else collection.unshift(...rows)
  if(shelfDraft===d&&dialog.open)closeShelfForm()
  else save()
 }catch(e){warn('Kaydedilemedi. '+String(e))}
 finally{busy=false;form.inert=false;form.querySelector('#shelfSubmit').textContent='Kaydet'}
}
document.addEventListener('paste',e=>{
 if(busy||!db)return
 const files=shelfImages(e.clipboardData?.files||[])
 if(!files.length)return
 if(dialog.open&&$('#shelfForm')){e.preventDefault();stageShelfFiles(files)}
 else if(!dialog.open&&!project&&$('.shelf')){
  e.preventDefault();openShelfForm($('.shelf').dataset.collection==='swipe',-1,files)
 }
},true)


// Materialize avatars once. Existing slides keep their original artwork after a profile edit.
async function shelfAvatarFile(){
 const png=profile.avatar
 if(shelfImage(db.avatarFile)===png)return db.avatarFile
 const bytes=Uint8Array.from(atob(png.split(',')[1]),c=>c.charCodeAt(0))
 const file=await importFile(new File([bytes],'Profil logosu.png',{type:'image/png'}))
 db.avatarFile=file;save()
 return file
}
async function insertBrand(payload,x=W/2,y=H/2){
 if(!project||busy)return
 const r=shelfItems().find(a=>a.id===payload)
 if(!r)return
 const owner=project,target=slide()
 if(r.kind==='Renk'||r.kind==='Font'){
  const font=r.kind==='Font'
  const match=o=>o&&!o.locked&&(o.kind==='text'||(!font&&o.kind==='block'))
  // Test design coordinates, independent of render timing, canvas zoom or handles.
  const under=arguments.length>1&&items().slice().reverse().find(o=>{
   if(!match(o))return false
   const a=-o.angle*Math.PI/180,dx=x-o.x,dy=y-o.y
   const u=dx*Math.cos(a)-dy*Math.sin(a),v=dx*Math.sin(a)+dy*Math.cos(a)
   return u>=0&&u<=o.w&&v>=0&&v<=o.h
  })
  const objects=under?[under]:sel().filter(match)
  if(font){
   if(!objects.length)return toast('Yazı tipini bir metnin üzerine bırak veya önce bir metin seç.')
   objects.forEach(o=>o.font=r.font)
   commit();refresh();return
  }
  const color=shelfColor(r.color)
  if(objects.length)objects.forEach(o=>o.color=color)
  else target.bg=color
  commit();refresh();return
 }
 let o
 if(shelfIsText(r.kind)){
  const signature=r.kind==='İmza'
  const size=Math.max(9,Math.round(Math.min(W,H)*(signature?.045:.068)))
  o=item('text',0,0,W*.82,size,{text:r.value,font:r.font,size,color:2,align:'center',spacing:-.035,line:1.12})
  const node=build(o,project)
  node.destroy()
  if(o.h>H*.84){const factor=H*.84/o.h;o.h*=factor;o.size*=factor}
 }else{
  let file=r.file
  if(r.avatar){
   busy=true
   try{file=await shelfAvatarFile()}
   catch(e){toast('Profil logosu eklenemedi. '+String(e));return}
   finally{busy=false}
   if(project!==owner||slide()!==target)return
  }
  const im=images.get(file)
  if(!im)return toast('Görsel bulunamadı. Marka öğesini düzenleyip dosyayı yeniden seç.')
  if(arguments.length>1&&frameAt(x,y)&&db.media.includes(file))return insert(4,db.media.indexOf(file),x,y)
  const ratio=r.kind==='Görsel'?.75:r.kind==='Logo'?.29:.36
  const scale=Math.min(W*ratio/im.width,H*ratio/im.height)
  o=item('media',0,0,im.width*scale,im.height*scale,{file,opacity:r.kind==='Filigran'?.32:1})
 }
 o.x=Math.round(Math.max(0,Math.min(W-o.w,x-o.w/2)))
 o.y=Math.round(Math.max(0,Math.min(H-o.h,y-o.h/2)))
 items().push(o);selected=[o.id];commit();refresh()
}

