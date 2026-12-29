function frameAt(x,y){
 return items().slice().reverse().find(o=>{
  if(!o.gallery||o.locked||o.hidden)return false
  const node=layer.findOne('#'+o.id)
  if(!node)return false
  const p=node.getTransform().copy().invert().point({x,y})
  return p.x>=0&&p.x<=o.w&&p.y>=0&&p.y<=o.h
 })
}
function chooseFrame(o){
 const input=document.createElement('input')
 input.type='file';input.accept='image/*'
 input.onchange=async()=>{
  if(!input.files.length||busy)return
  busy=true
  try{
   const file=await importFile(input.files[0])
   Object.assign(o,{file,zoom:1,panX:.5,panY:.5})
   if(project&&items().includes(o)){selected=[o.id];commit();refresh();library()}
   else save()
  }catch(err){toast(String(err))}finally{busy=false}
 }
 input.click()
}
function placeLibraryItem(o,x,y){
 o.x=x-o.w/2;o.y=y-o.h/2
 items().push(o);selected=[o.id];commit();refresh()
}
function placeFrame(x,y){
 const size=Math.min(W,H)*.5
 placeLibraryItem(item('media',0,0,size,size,{gallery:true,mask:'Dikdörtgen',radius:8}),x,y)
}
function visualTile(t,i,name,body,group=''){
 return `<button class="visualTile" data-group="${group}" draggable="true" ondragstart="event.dataTransfer.setData('asset','[${t},${i}]')" onclick="insert(${t},${i})" title="${esc(name)}"><span>${body}</span><small>${esc(name)}</small></button>`
}
const tileImage=src=>`<img draggable="false" src="${esc(src)}">`
const blockPreviews=new Map()
function blockPreview(i){
 if(!blockPreviews.has(i)){
  const o=block(i)
  if([11,14,15].includes(i))o.w=o.h=330
  o.x=(930-o.w)/2;o.y=(470-o.h)/2
  const src=thumb({width:930,height:470,font:'Helvetica Neue',colors:['','#f2f5f3','#163e34','#8ca499'],slides:[{items:[o]}]},0,320)
  blockPreviews.set(i,src)
 }
 return tileImage(blockPreviews.get(i))
}
function visualLibrary(lib,t){
 const components=t===7
 const groups=components?['Görsel','Grafikler','Metrikler','Şekiller','Arayüz']:['Hazır','Özel']
 const tiles=[]
 if(components){
  tiles.push(visualTile(7,0,'Görsel alanı',icon('image-plus'),'Görsel'))
  for(let i=0;i<socialStart;i++)tiles.push(visualTile(3,i,elements[i],blockPreview(i),groups[i<7?2:i<10?1:i<16?3:4]))
 }else{
  if(t===2)logos.forEach(([name],i)=>tiles.push(visualTile(2,i,name,tileImage(images.get('logo'+i)?.src||logoSrc(i)),'Hazır')))
  else socialIcons.forEach(([name,path],i)=>tiles.push(visualTile(3,i+socialStart,name,`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`,'Hazır')))
  db.vectors?.forEach((v,i)=>{if(v.tab===t)tiles.unshift(visualTile(8,i,v.name,tileImage(vectorSource(v.svg)),'Özel'))})
 }
 lib.innerHTML+=(components?btn('chart-column','Grafik oluştur','chartForm()','outline full'):btn('plus','SVG ekle',`vectorForm(${t})`,'outline full'))+
 `<input type="search" aria-label="Ara" placeholder="${t===2?'Logo':components?'Bileşen':'İkon'} ara…" oninput="filterVisuals(this.parentElement)"><select aria-label="Kategori" onchange="filterVisuals(this.parentElement)">${options(['Tümü',...groups],'Tümü')}</select><div class="visualGrid ${components?'components':''}">${tiles.join('')}</div><p hidden id="noVisual">Eşleşme bulunamadı.</p>`
 paint()
}
function filterVisuals(lib){
 const q=shelfFold(lib.querySelector('input').value.trim()),s=lib.querySelector('select')
 let count=0
 for(const b of lib.querySelectorAll('.visualTile')){
  b.hidden=!!((s.selectedIndex&&b.dataset.group!==s.value)||!shelfFold(b.title).includes(q))
  if(!b.hidden)count++
 }
 $('#noVisual').hidden=count>0
}
const vectorSource=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
function vectorForm(t){
 modal('SVG ekle',field('Ad','<input id="svgName" maxlength="64">')+field('SVG kodu','<textarea rows="8" id="svgCode" placeholder="&lt;svg …&gt;…&lt;/svg&gt;"></textarea>')+'<p id="svgError"></p>'+btn('plus','Kaydet',`saveVector(${t})`,'primary'))
}
async function saveVector(t){
 const name=$('#svgName').value.trim(),raw=$('#svgCode').value.trim()
 try{await registerVector(t,name,raw)}
 catch(e){$('#svgError').textContent=e.message;return}
 save();dialog.close();library(t)
}
async function registerVector(t,name,raw){
 if(!name||!raw||raw.length>500000||/<!DOCTYPE/i.test(raw))throw Error('Ad ve geçerli bir SVG kodu gir.')
 const doc=new DOMParser().parseFromString(raw,'image/svg+xml'),root=doc.documentElement
 if(root.localName!=='svg'||doc.querySelector('parsererror,script,foreignObject,iframe,animate,set,animateTransform'))throw Error('Statik bir SVG kullan.')
 for(const n of doc.querySelectorAll('*'))for(const a of n.attributes){
  if(/^on/i.test(a.name)||a.localName==='href'&&!a.value.startsWith('#'))throw Error('Harici bağlantı ve olay içeren SVG desteklenmiyor.')
 }
 root.setAttribute('xmlns','http://www.w3.org/2000/svg')
 const v={name,tab:t,id:uid(),svg:new XMLSerializer().serializeToString(root)}
 try{await load(v.id,vectorSource(v.svg))}catch{throw Error('SVG görüntülenemedi.')}
 ;(db.vectors??=[]).push(v)
 return v
}
function placeVector(i,x,y){
 const v=db.vectors[i],im=images.get(v.id)
 if(!im||!im.width||!im.height)return toast('SVG açılamadı.')
 const k=Math.min(W,H)*(v.tab===2?.25:.13)/Math.max(im.width,im.height)
 placeLibraryItem(item('media',0,0,im.width*k,im.height*k,{file:v.id}),x,y)
}
function mediaGrid(lib){
 if(db.media.length)lib.innerHTML+=btn('list-checks','Seç','selectMedia()','outline full')
 lib.innerHTML+=`<div class="visualGrid mediaGrid">${db.media.map((file,i)=>`<div>${visualTile(4,i,db.mediaNames?.[file]||'Görsel',tileImage(images.get(file)?.src||''))}${btn('trash-2','',`removeMedia(${i})`,'danger','Medyadan sil')}</div>`).join('')}</div>`
 paint()
}
function selectMedia(){
 const lib=$('#lib'),files=[...db.media],chosen=new Set()
 lib.innerHTML=`<div class="mediaTools">
 <div class="row spread"><b id="mediaCount" aria-live="polite"></b>${btn('','Vazgeç','library(4)')}</div>
 <button class="outline full" id="allMedia"></button>
 <button class="danger full" id="deleteMedia">${icon('trash-2')} Seçilenleri sil</button></div>
 <div class="visualGrid mediaGrid multiMedia">${files.map(file=>{
  const name=esc(db.mediaNames?.[file]||'Görsel')
  return `<button class="visualTile" aria-pressed="false" title="${name}"><span>${tileImage(images.get(file)?.src||'')}</span><small>${name}</small></button>`
 }).join('')}</div>`
 const tiles=[...lib.querySelectorAll('.multiMedia button')]
 function sync(){
  $('#mediaCount').textContent=chosen.size+' seçildi'
  $('#allMedia').textContent=chosen.size===files.length?'Seçimi temizle':'Tümünü seç'
  $('#deleteMedia').disabled=!chosen.size
  tiles.forEach((b,i)=>b.setAttribute('aria-pressed',chosen.has(files[i])))
 }
 tiles.forEach((b,i)=>b.onclick=()=>{
  const file=files[i]
  if(chosen.has(file))chosen.delete(file)
  else chosen.add(file)
  sync()
 })
 $('#allMedia').onclick=()=>{
  if(chosen.size===files.length)chosen.clear()
  else files.forEach(file=>chosen.add(file))
  sync()
 }
 $('#deleteMedia').onclick=()=>confirmMediaRemoval(new Set(chosen))
 sync();paint();lib.scrollTop=0
}
function mediaUses(file){return listedMediaUses(new Set([file]))}
function listedMediaUses(files,preview=true){
 const uses=[]
 const matches=o=>o.kind==='media'&&files.has(o.file)||o.kind==='text'&&files.has(o.fx?.file)
 for(const post of db.posts){
  post.slides?.forEach((s,page)=>{
   const layers=s.items.filter(o=>walk([o]).some(matches))
   if(!layers.length)return
   uses.push({slide:true,postId:post.id,page:page+1,layerIds:walk(s.items).filter(matches).map(o=>o.id),name:post.name,label:`Slayt ${page+1} / ${post.slides.length} · ${layers.map(o=>o.layerName||(o.hidden?'Gizli katman':o.gallery?'Görsel alanı':o.kind==='text'?'Metin dolgusu':'Görsel')).join(', ')}`,
    image:preview&&thumb(post,page,120),open(){
     const switching=project!==post
     if(switching)edit(post)
     jump(page)
     if(switching)resetHistory()
     selected=layers.map(o=>o.id);layersOpen=layers.some(o=>o.hidden||o.locked)
     attach();inspect();$('#inspect').scrollTop=0
    }})
  })
  for(const c of post.components||[])if(c.source&&walk([c.source]).some(matches)&&!post.slides?.some(s=>s.items.some(o=>o.link===c.id)))uses.push({name:post.name,label:'Kayıtlı bileşen · '+c.name})
 }
 for(const s of db.savedSlides||[])if(walk(s.slide.items).some(matches))uses.push({name:s.name,templateId:s.id,label:'Şablonlarım',image:preview&&thumb({...s,slides:[copy(s.slide)]},0,120),open(){onlyStars=false;library(0);$('#lib').scrollTop=0}})
 for(const [i,x] of db.ideas.entries())if(files.has(x.photo))uses.push({name:x.name,label:'Fikir kutusu',open:()=>idea(i)})
 for(const [i,x] of (db.assets||[]).entries())if(files.has(x.file))uses.push({name:x.name,label:'Marka öğesi',open:()=>openShelfForm(false,i)})
 if(files.has(db.kit.logo))uses.push({name:profile.name,label:'Marka kiti'})
 for(const x of db.typeStyles||[])if(files.has(x.style?.fx?.file))uses.push({name:x.name,label:'Yazı stili'})
 return uses
}
function emptyImage(o){
 delete o.file;delete o.panX;delete o.panY;delete o.zoom
 o.gallery=true
 o.mask||='Dikdörtgen'
}
function clearMediaLayers(objects,files){
 let changed=false
 for(const o of walk(objects)){
  if(o.kind==='media'&&files.has(o.file)){emptyImage(o);changed=true}
  if(o.kind==='text'&&files.has(o.fx?.file)){delete o.fx.file;changed=true}
 }
 return changed
}
function deleteListedMedia(files){
 if(!files.size||[...files].some(file=>!db.media.includes(file)))return dialog.close()
 const changed=detachListedMedia(files)
 dialog.close()
 if(changed.includes(project?.id)){commit();refresh()}else save()
 library(4)
}
function detachListedMedia(files){
 const affected=[]
  for(const post of db.posts){
   let changed=false
   for(const s of post.slides||[])if(clearMediaLayers(s.items,files))changed=true
   for(const c of post.components||[])if(c.source&&clearMediaLayers([c.source],files))changed=true
   if(changed){
    post.updated=Date.now()
    affected.push(post.id)
   }
  }
 db.media=db.media.filter(file=>!files.has(file))
 for(const file of files)delete db.mediaNames?.[file]
 if(files.has(db.avatarFile))delete db.avatarFile
 return affected
}
function removeMedia(i){
 confirmMediaRemoval(new Set([db.media[i]]))
}
function confirmMediaRemoval(files){
 const uses=listedMediaUses(files)
 const count=uses.filter(u=>u.slide).length
 const rows=uses.map((u,j)=>{
  const tag=u.open?'button':'div'
  return `<${tag} class="refRow" data-use="${j}">${u.image?tileImage(u.image):icon('link')}<span><small>${esc(u.label)}</small>${esc(u.name)}</span>${u.open?icon('arrow-up-right'):''}</${tag}>`
 }).join('')
 const message=(count?`Seçtiğin ${files.size} görsel medya listesinden ve toplam ${count} slayttan kaldırılacak. Görsel alanlarının boyutu ve konumu korunacak.`:`Seçtiğin ${files.size} görseli medya listesinden silmek istiyor musun?`)+(uses.length>count?' Slayt dışındaki kayıtlar korunacak.':'')
 const actions='<div class="row spread mediaActions">'+btn('','Vazgeç','dialog.close()')+btn('trash-2',count?'Bağlı slaytlardan kaldır ve sil':'Sil','','danger')+'</div>'
 const previews=[...files].map(file=>`<div class="mediaInfo">${tileImage(images.get(file)?.src||'')}<span>${esc(db.mediaNames?.[file]||file)}</span></div>`).join('')
 modal(files.size>1?'Seçilen görselleri sil':rows?'Görselin kullanıldığı yerler':'Medyadan sil',`<div class="mediaSummary">${previews}</div><p>${message}</p><div class="refRows">${rows}</div>${actions}`)
 for(const b of dialog.querySelectorAll('button[data-use]'))b.onclick=()=>{dialog.close();uses[b.dataset.use].open()}
 dialog.querySelector('.danger').onclick=()=>deleteListedMedia(files)
}
function clearFrame(){
 const o=one()
 if(!o?.gallery||o.locked)return
 emptyImage(o)
 commit();refresh()
}
function savedTemplates(){
 const button=btn('bookmark-plus','Şablon olarak kaydet','saveSlideForm()','full outline')
 if(!db.savedSlides?.length||onlyStars)return button
 return button+'<h3>Şablonlarım</h3><div class="visualGrid personal">'+db.savedSlides.map((s,i)=>`<div><button class="visualTile" onclick="useSavedSlide(${i})">${tileImage(thumb({...s,slides:[copy(s.slide)]},0,200))}<small>${esc(s.name)}</small></button>${btn('trash-2','',`removeSavedSlide(${i})`,'danger','Şablonu sil')}</div>`).join('')+'</div><h3>Hazır şablonlar</h3>'
}
function removeSavedSlide(i){
 modal('Şablonu sil',`<p>${esc(db.savedSlides[i].name)}</p><p>Bu şablonla oluşturduğun sayfalar korunacak.</p>`+btn('trash-2','Sil','','danger'))
 dialog.querySelector('.danger').onclick=()=>{db.savedSlides.splice(i,1);dialog.close();save();library(0)}
}
function saveSlideForm(){
 modal('Şablon olarak kaydet',field('Şablon adı',`<input id="presetTitle" maxlength="80" value="${esc(project.name)} · ${idx+1}">`)+btn('check','Kaydet','','primary'))
 dialog.querySelector('.primary').onclick=()=>{
  const name=$('#presetTitle').value.trim()
  if(!name)return
  storeSlideTemplate(project,idx,name)
  dialog.close();save();onlyStars=false;library(0)
 }
}
function storeSlideTemplate(p,index,name){
 const slide=copy(p.slides[index])
 for(const o of walk(slide.items)){delete o.link;if(o.kind==='text')o.font||=p.font}
 const saved={id:uid(),name,slide,width:p.width,height:p.height,colors:copy(slide.colors||p.colors),font:p.font,progress:p.progress}
 ;(db.savedSlides??=[]).unshift(saved)
 return saved
}
function savedSlideCopy(s,w,h){
 const next=resizeSlide(s.slide,s.width,s.height,w,h)
 next.items=next.items.map(fresh)
 next.colors=copy(s.colors)
 return next
}
function useSavedSlide(i){
 const next=savedSlideCopy(db.savedSlides[i],W,H)
 if(templateChoice!==-2)next.colors=copy(choice(0))
 if(items().length){project.slides.splice(idx+1,0,next);jump(idx+1)}
 else{project.slides[idx]=next;jump(idx)}
 commit()
}
function planSources(){
 return `<div class="sourceBlock">İçerik veya fikir seç<button id="planSource" onclick="openSourcePicker(true)">${icon('search')}<span>İçerik ve fikirlerde ara</span>${icon('chevron-right')}</button></div>`
}
function chooseStudioIdea(){openSourcePicker(false)}
function openSourcePicker(planning){
 const title=planning?'İçerik veya fikir seç':'Fikirden oluştur'
 const ideas=db.ideas.map((x,i)=>({x,key:'i'+i,tag:x.tag||'Genel',post:ideaPost(x)})).filter(r=>planning||!r.post)
 const posts=planning?db.posts.map((x,i)=>({x,key:'p'+i,post:x,tag:x.type||'İçerik'})):[]
 const all=[...posts,...ideas]
 const tabs=planning?['Tümü','İçerikler','Fikirler']:['Tümü',...new Set(ideas.map(r=>r.tag))]
 const body=`<div class="ideaPicker">
 <div class="ideaQuery">${icon('search')}<input type="search" autocomplete="off" placeholder="Başlık, kategori veya not ara" aria-label="Fikir ara"></div>
 <div class="pickTabs">${tabs.map((t,i)=>`<button data-filter="${i}">${esc(t)}</button>`).join('')}</div>
 <div class="pickMeta"><small id="ideaCount"></small>${planning?btn('plus','Yeni içerik','','freshPlan'):''}</div>
 <div class="ideaOptions"></div></div>`
 const host=planning?document.createElement('dialog'):dialog
 if(planning){
  document.body.append(host)
  host.innerHTML=`<div class="row spread"><h2>${title}</h2><button aria-label="Kapat">${icon('x')}</button></div>`+body
  host.querySelector('button').onclick=()=>host.close()
  host.onclose=()=>host.remove()
  host.querySelector('.freshPlan').onclick=()=>{host.close();if(planDraft.sourceIdea)details(null,$('#pdate').value)}
  host.showModal()
 }else modal(title,body)
 const query=host.querySelector('input'),list=host.querySelector('.ideaOptions')
 let filter=0
 const previews=new Map()
 function render(){
  const q=shelfFold(query.value.trim())
  const rows=all.filter(({x,key,tag})=>(!filter||(planning?key.startsWith(filter===1?'p':'i'):tag===tabs[filter]))&&shelfFold([x.name,tag,x.note,x.caption].join(' ')).includes(q))
  host.querySelector('#ideaCount').textContent=rows.length+(planning?' sonuç':' fikir')
  for(const b of host.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',+b.dataset.filter===filter)
  list.innerHTML=rows.map(({x,post,key,tag})=>{
   const idea=key[0]==='i'
   if(!previews.has(key)){
    const src=idea?images.get(x.photo)?.src:post.slides?.length?thumb(post,0,96):null
    previews.set(key,src?tileImage(src):icon(idea?'lightbulb':'file-text'))
   }
   const info=[idea?'Fikir':tag,idea?tag:states[statusOf(post)],post?.date?fmt(post.date):''].filter(Boolean)
   return `<button data-key="${key}"><span class="pickThumb ${idea?'bulb':''}">${previews.get(key)}</span><span class="pickText">${esc(x.name)}<small>${esc(info.join('  ·  '))}</small></span>${icon('chevron-right')}</button>`
  }).join('')||'<p>Sonuç bulunamadı. Başka bir kelime dene.</p>'
  list.scrollTop=0;paint()
 }
 list.onclick=e=>{
  const key=e.target.closest('[data-key]')?.dataset.key
  if(!key)return
  host.close()
  if(planning)pickPlan(key)
  else fromIdea(+key.slice(1))
 }
 for(const b of host.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=+b.dataset.filter;render()}
 query.oninput=render
 query.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()}
 render();query.focus()
}
function pickPlan(key){
 const date=$('#pdate').value||today(),i=+key.slice(1)
 const idea=key.startsWith('i')?db.ideas[i]:null
 const post=idea?ideaPost(idea):db.posts[i]
 if(post){
  details(post.id)
  $('#pdate').value=date;$('#pstate').selectedIndex=2
  if(post.date&&post.date!==date)$('.planCopy').prepend(Object.assign(document.createElement('p'),{textContent:'Kaydettiğinde '+fmt(post.date)+' tarihli plan bu güne taşınacak.'}))
 }else if(idea){
  planDraft.sourceIdea=idea
  $('#planSource span').textContent=idea.name;$('#pname').value=idea.name;$('#caption').value=idea.note||'';$('#ptype').value='Carousel'
 }else details(null,date)
}

let layersOpen=false
function inspectorTabs(){
 return '<div class="inspectorTabs">'+[false,true].map(v=>btn('',v?'Katmanlar':'Özellikler',`layersOpen=${v};inspect();document.getElementById('inspect').scrollTop=0`,layersOpen===v?'chosen':'')).join('')+'</div>'
}
function layerName(o){
 return o.layerName||({text:o.text,logo:logos[o.n]?.[0],group:'Grup',media:db.mediaNames?.[o.file]||db.vectors?.find(v=>v.id===o.file)?.name||'Görsel',block:elements[o.n]}[o.kind])||'Katman'
}
function layerList(){
 const rows=items().map((o,i)=>{
  const type={text:'type',logo:'shapes',media:'image',group:'folder',block:'square'}[o.kind]
  const name=esc(layerName(o))
  return `<div class="layerRow ${selected.includes(o.id)?'picked':''}" draggable="true"
   ondragstart="event.dataTransfer.setData('layer-index','${i}')"
   ondragover="event.preventDefault();this.classList.add('over')" ondragleave="this.classList.remove('over')" ondrop="dropLayer(event,${i})">
   ${icon('grip-vertical')}
   <button class="layerName" title="${name}" onclick="selectLayer(${i},event.shiftKey)" ondblclick="renameLayer(${i})">${icon(type)}<span class="cut">${name}</span></button>
   ${btn('pencil','',`renameLayer(${i})`,'','Adı değiştir')}
   ${btn(o.locked?'lock':'lock-open','',`toggleLayer(${i},'locked')`,o.locked?'on':'',o.locked?'Kilidi aç':'Kilitle')}
   ${btn(o.hidden?'eye-off':'eye','',`toggleLayer(${i},'hidden')`,o.hidden?'on':'',o.hidden?'Göster':'Gizle')}
  </div>`
 }).reverse().join('')
 return `<label class="snapCheck"><input type="checkbox" ${workspace.snap===false?'':'checked'} onchange="workspace.snap=this.checked;save()"> Akıllı hizalama</label>
 <small>${rows?'Sıralamak için satırları sürükle.':'Bu sayfada henüz katman yok.'}</small><div class="layerRows">${rows}</div>`
}
function toggleLayer(i,key){
 const o=items()[i]
 o[key]=!o[key]
 if(o.hidden)selected=selected.filter(id=>id!==o.id)
 commit();refresh()
}
function renameLayer(i){
 const o=items()[i]
 modal('Katman adı',`<form><input aria-label="Katman adı" maxlength="100" value="${esc(layerName(o))}"><button class="primary full">Kaydet</button></form>`)
 const input=dialog.querySelector('input')
 dialog.querySelector('form').onsubmit=e=>{
  e.preventDefault();o.layerName=input.value.trim()
  dialog.close();commit();inspect()
 }
 input.select()
}
function dropLayer(e,to){
 e.preventDefault();e.currentTarget.classList.remove('over')
 const raw=e.dataTransfer.getData('layer-index')
 if(!/^\d+$/.test(raw)||!items()[+raw]||+raw===to)return
 const [o]=items().splice(+raw,1)
 items().splice(to,0,o);selected=[o.id];commit();refresh()
}
