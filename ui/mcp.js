// MCP commands execute inside the app so there is only one SQLite writer.
;(()=>{
 const requireValue=(value,message)=>{if(!value)throw Error(message);return value}
 function validate(schema,value,key='arguments'){
  const fail=()=>{throw Error('Geçersiz alan: '+key)}
  if(schema.type==='object'){
   if(!value||typeof value!=='object'||Array.isArray(value))fail()
   for(const name of schema.required)if(!Object.hasOwn(value,name))fail()
   for(const [name,v] of Object.entries(value)){
    if(!Object.hasOwn(schema.properties,name))fail()
    validate(schema.properties[name],v,name)
   }
  }else if(schema.type==='array'){
   if(!Array.isArray(value)||value.length>schema.maxItems)fail()
   value.forEach(v=>validate(schema.items,v,key))
  }else if(schema.type==='integer'||schema.type==='number'){
   if(!Number.isFinite(value)||schema.type==='integer'&&!Number.isInteger(value)||value<schema.minimum||value>schema.maximum)fail()
  }else if(typeof value!==schema.type||schema.enum&&!schema.enum.includes(value)||schema.maxLength&&(value.length>schema.maxLength||value.includes('\0')))fail()
 }
 const fonts=()=>Array.from(new DOMParser().parseFromString(fontSelect('',''),'text/html').querySelectorAll('option'),o=>o.value)
 const lookup=(arr,name)=>requireValue(arr.find(v=>v===name),'Bulunamadı: '+name)
 const colors=()=>[...palettes(),...posters,galleryPalette,db.kit.colors]
 const texts=s=>walk(s.items).filter(o=>o.kind==='text')
 const personal=id=>requireValue(db.savedSlides?.find(s=>s.id===id),'Kişisel şablon bulunamadı.')
 const templateInfo=({id,name,width,height,slide})=>({savedTemplateId:id,name,width,height,texts:texts(slide).map(o=>o.text),frames:walk(slide.items).filter(o=>o.gallery).length})
 const vectorInfo=({id,name,tab})=>({vectorId:id,name,category:tab===2?'logo':'icon'})
 function catalog(){
  const blocks=elements.map((name,block)=>({name,block}))
  return {icons:blocks.slice(socialStart),components:blocks.slice(0,socialStart),savedTemplates:(db.savedSlides||[]).map(templateInfo),vectors:(db.vectors||[]).map(vectorInfo),blocks:elements,favorites:db.stars||[],kit:db.kit,fonts:fonts(),palettes:colors(),styles:presets().map(p=>p.name),
   templates:templates.map((name,id)=>({name,id,texts:texts(template(id)).map(o=>o.text)})),
   logos:logos.map(l=>l[0]),assets:shelfItems().map(({id,name,kind,color,value})=>({id,name,kind,color,value}))}
 }
 function title(t){return requireValue(t?.trim(),'Başlık gerekli.')}
 function validDate(d){
  if(d)requireValue(/^\d{4}-\d{2}-\d{2}$/.test(d)&&dateKey(day(d))===d,'Tarih YYYY-MM-DD olmalı.')
 }
 function plan(p,a){
  if(a.name!==undefined)p.name=title(a.name)
  if(a.type!==undefined)p.type=title(a.type)
  if(a.caption!==undefined)p.caption=a.caption
  validDate(a.date)
  if(a.date!==undefined){p.date=a.date;p.status=p.date?2:0}
  if(a.time!==undefined)p.time=requireValue(/^([01]\d|2[0-3]):[0-5]\d$/.test(a.time),'Geçersiz saat')&&a.time
  if(a.status)p.status=['draft','ready','scheduled'].indexOf(a.status)
  requireValue(p.status!==2||p.date,'Plan için tarih gerekli.')
  if(a.shared)p.shared=[...new Set(a.shared.map(n=>lookup(networks,n)))]
 }
 function replaceText(o,text){
  requireValue(!o.locked,'Kilitli katman.')
  o.text=text;delete o.spans;delete o.highlight
 }
 function compose(p,a,original){
  const saved=a.savedTemplateId!==undefined?personal(a.savedTemplateId):null
  requireValue(!saved||a.template===undefined,'Tek bir şablon seç.')
  const creating=!original||a.template!==undefined||!!saved
  const n=a.template??0
  const s=saved?savedSlideCopy(saved,p.width,p.height):creating?template(n):original
  if(creating&&n>=13&&n<=16)s.colors=copy(posters[n-13])
  if(a.palette){
   s.colors=copy(requireValue(colors().find(v=>v[0]===a.palette),'Palet bulunamadı.'));delete s.bg
  }
  const layers=texts(s)
  if(creating&&!saved&&n!==17&&layers.length)requireValue(a.texts?.length,'Şablon metinlerini texts ile ver.')
  if(a.texts){
   requireValue(a.texts.length<=layers.length,'Fazla metin. Şablon kapasitesi: '+layers.length)
   layers.forEach((o,i)=>replaceText(o,a.texts[i]??''))
  }
  for(const o of layers){
   if(a.style)Object.assign(o,copy(requireValue(presets().find(r=>r.name===a.style),'Tipografi bulunamadı.').style))
   if(a.font)o.font=lookup(fonts(),a.font)
  }
  const result=creating&&!saved?resizeSlide(s,1080,1350,p.width,p.height):s
  if(a.logo){
   const id=logos.findIndex(r=>r[0]===a.logo)
   requireValue(id>=0,'Logo bulunamadı.')
   const existing=result.items.find(o=>o.kind==='logo')
   if(existing)existing.n=id
   else{const w=Math.min(p.width,p.height)*.13;result.items.push(item('logo',(p.width-w)/2,p.height*.08,w,w,{n:id}))}
  }
  if(a.assetId){
   const r=requireValue(shelfItems().find(r=>r.id===a.assetId),'Marka öğesi bulunamadı.')
   if(shelfIsText(r.kind)){
    const size=Math.min(p.width,p.height)*.05
    result.items.push({...txt(r.value,p.height*.84,size,2,p.width*.84,p.width*.08),font:r.font})
   }else if(r.kind==='Renk')result.bg=shelfColor(r.color)
   else if(r.kind==='Font')texts(result).forEach(o=>o.font=r.font)
   else{
    const file=r.avatar?db.avatarFile:r.file
    const im=requireValue(images.get(file),'Görsel bulunamadı.')
    const k=Math.min(p.width*.28/im.width,p.height*.15/im.height)
    result.items.push(item('media',(p.width-im.width*k)/2,p.height*.08,im.width*k,im.height*k,{file}))
   }
  }
  if(a.componentId)result.items.push(fresh(requireValue(p.components?.find(c=>c.id===a.componentId),'Bileşen bulunamadı.').source))
  if(a.frameFiles){
   const frames=walk(result.items).filter(o=>o.gallery)
   requireValue(a.frameFiles.length<=frames.length,'Görsel alanı sayısı yetersiz.')
   a.frameFiles.forEach((file,i)=>paintLayer(frames[i],{file}))
  }
  return result
 }
 function summary(p){
  const {id,name,date,time,type,shared,status,updated,width,height}=p
  return {id,name,date,time,type,shared,status,displayStatus:states[statusOf(p)],updated,width,height,pages:p.slides?.length||0}
 }
 function libraryChange(a){
  const entries=db.ideas,i=a.index??entries.length
  if(a.index!==undefined)requireValue(entries[i],'Fikir bulunamadı.')
  const r={...entries[i],name:title(a.name)}
  r.note=a.note??r.note??''
  r.tag=a.group??r.tag??''
  if(a.linkedPostId==='')delete r.postId
  else if(a.linkedPostId){
   requireValue(findPost(a.linkedPostId),'İçerik bulunamadı.')
   requireValue(!ideaPost(r)||r.postId===a.linkedPostId,'Fikir zaten bir içeriğe bağlı.')
   requireValue(!entries.some((v,j)=>j!==i&&v.postId===a.linkedPostId),'İçerik zaten bağlı.')
   r.postId=a.linkedPostId
  }
  if(a.file!==undefined){
   if(a.file)r.photo=media(a.file);else delete r.photo
  }
  entries[i]=r
  return {index:i,entry:r}
 }
 const hex=v=>requireValue(/^#[a-f0-9]{6}$/i.test(v),'Geçersiz renk.')&&v
 const media=v=>lookup(db.media,v)
 const font=v=>lookup(fonts(),v)
 const palette=v=>copy(requireValue(colors().find(c=>c[0]===v),'Palet bulunamadı.'))
 function checkName(o,a){requireValue(o&&o.name===a.confirmName,'Kayıt adı eşleşmiyor. Listeyi yenile.')}
 function removeEntry(arr,key,id){
  const i=arr?.findIndex(o=>o[key]===id)??-1
  requireValue(i>=0,'Kayıt bulunamadı.')
  arr.splice(i,1);return {deleted:id}
 }
 function upsert(key,value,defaults){
  const arr=db[key]||[],i=arr.findIndex(r=>(r.name||r[0])===(value.name||value[0]))
  requireValue(!defaults.includes(value.name||value[0]),'Yerleşik adı kullanamazsın.')
  if(i<0)arr.push(value);else arr[i]=value
  db[key]=arr
  return {saved:value}
 }
 function mediaReport(ids){
  requireValue(ids.length,'En az bir görsel seç.')
  const files=new Set(ids.map(media))
  const uses=listedMediaUses(files,false).map(({name,label,postId,page,layerIds,templateId})=>({name,label,postId,page,layerIds,templateId}))
  return {files:[...files],slideCount:uses.filter(u=>u.page).length,uses}
 }
 function scopedRead(name){
  switch(name){
   case 'get_profile':return {id:profile.id,name:profile.name,channels:profile.channels,handles:profile.handles,kit:db.kit,posts:db.posts.length,ideas:db.ideas.length,media:db.media.length}
   case 'get_settings':return {start:startupPage(),pages,snap:workspace.snap!==false,alerts:!!workspace.alerts,history:(workspace.mcpHistory||[]).filter(r=>r.profileId===profile.id)}
   case 'list_media':return {media:db.media.map(file=>({file,name:db.mediaNames?.[file],width:images.get(file)?.width,height:images.get(file)?.height}))}
  }
 }
 async function profileOp(name,a){
  switch(name){
   case 'create_profile':case 'update_profile':{
    const p=name==='create_profile'?newProfile(title(a.name)):profile
    const changes={}
    if(a.channels){requireValue(a.channels.length,'En az bir platform seç.');changes.channels=[...new Set(a.channels.map(n=>lookup(networks,n)))]}
    if(a.name!==undefined)changes.name=title(a.name)
    if(a.avatarFile!==undefined){
     const im=a.avatarFile&&requireValue(images.get(media(a.avatarFile)),'Görsel bulunamadı.')
     changes.avatar=im?im.src:''
    }
    Object.assign(p,changes)
    if(p!==profile)workspace.profiles.push(p)
    return {id:p.id,name:p.name,channels:p.channels}
   }
   case 'delete_profile':{
    checkName(profile,a)
    requireValue(!project&&workspace.profiles.length>1,'Editörü kapat. Son profil silinemez.')
    const removed=profile.id
    workspace.profiles=workspace.profiles.filter(p=>p.id!==removed)
    workspace.mcpHistory=workspace.mcpHistory?.filter(r=>r.profileId!==removed)
    workspace.active=workspace.profiles[0].id
    await activateWorkspace()
    return {deleted:removed,active:profile.id}
   }
   case 'update_settings':
    if(a.alerts&&!workspace.alerts)requireValue(await call('permission'),'Bildirim izni verilmedi.')
    for(const k of ['start','snap','alerts'])if(a[k]!==undefined)workspace[k]=a[k]
    return scopedRead('get_settings')
   case 'delete_library_item':{
    const arr=db.ideas
    checkName(arr?.[a.index],a)
    arr.splice(a.index,1)
    return {deleted:a.index,collection:a.collection}
   }
   case 'delete_asset':return removeEntry(db.assets,'id',a.assetId)
   case 'save_asset':{
    const arr=db.assets||[],i=arr.findIndex(r=>r.id===a.assetId)
    requireValue(a.assetId===undefined||i>=0,'Marka öğesi bulunamadı.')
    const old=arr[i],r={name:title(a.name),kind:a.kind,id:old?.id||uid(),tags:a.tags||old?.tags||[]}
    if(shelfIsImage(a.kind))r.file=media(a.file??old?.file)
    else if(a.kind==='Renk')r.color=hex(a.color??old?.color)
    else{r.value=title(a.value??old?.value);r.font=font(a.font||old?.font||db.kit.font)}
    if(i<0)arr.push(r);else arr[i]=r
    db.assets=arr;return r
   }
   case 'import_svg':return vectorInfo(await registerVector(a.category==='logo'?2:3,title(a.name),a.svg.trim()))
   case 'delete_template':{
    checkName(personal(a.savedTemplateId),a)
    return removeEntry(db.savedSlides,'id',a.savedTemplateId)
   }
   case 'delete_media_batch':{
    const report=mediaReport(a.files)
    requireValue(a.clearSlides||!report.slideCount,'Slaytlarda kullanılan görseller var. media_usage ile kontrol et.')
    const affected=detachListedMedia(new Set(report.files))
    return {deleted:report.files,slideCount:report.slideCount,affected}
   }
   case 'import_media':{
    const bytes=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0))
    const mime=bytes[0]===137?'image/png':bytes[0]===255?'image/jpeg':bytes[0]===82?'image/webp':''
    requireValue(mime&&bytes.length<=10485760,'PNG, JPEG veya WebP gerekli.')
    const file=await importFile(new File([bytes],title(a.name),{type:mime}))
    return {file}
   }
   case 'import_font':{
    const family=title(a.name)
    requireValue(/^[\p{L}\p{N} -]{1,60}$/u.test(family)&&!fonts().includes(family),'Geçersiz veya mevcut font adı.')
    const bytes=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0))
    requireValue(bytes.length<=10485760,'Font çok büyük.')
    const face=await new FontFace(family,bytes,{weight:'100 900'}).load()
    const file=uid()+'.'+a.extension
    await call('storeFont',profile.folder,file,a.data)
    document.fonts.add(face);profileFaces.set(file,face)
    ;(db.fonts??=[]).push({family,file})
    return {family,file}
   }
   case 'delete_font':case 'delete_media':{
    requireValue(!project,'Kaynak kaldırmadan önce editörü kapat.')
    if(name==='delete_font'){
     const refs=JSON.stringify([db.posts,db.assets,db.ideas,db.kit,db.typeStyles,db.savedSlides])
     requireValue(!refs.includes(JSON.stringify(a.font)),'Kullanımdaki kaynak kaldırılamaz.')
     const r=requireValue(db.fonts?.find(f=>f.family===a.font),'Yüklü font bulunamadı.')
     if(profileFaces.has(r.file))document.fonts.delete(profileFaces.get(r.file))
     profileFaces.delete(r.file)
     return removeEntry(db.fonts,'family',a.font)
    }
    media(a.file)
    const uses=listedMediaUses(new Set([a.file]),false)
    requireValue(!uses.length,'Görsel kullanımda. '+uses.map(u=>u.name+' · '+u.label).join(', '))
    db.media.splice(db.media.indexOf(a.file),1)
    delete db.mediaNames?.[a.file];images.delete(a.file)
    if(db.avatarFile===a.file)delete db.avatarFile
    return {deleted:a.file}
   }
   case 'set_brand_kit':{
    const kit=copy(db.kit)
    if(a.font!==undefined)kit.font=font(a.font)
    if(a.palette!==undefined)kit.colors=palette(a.palette)
    db.kit=kit;return kit
   }
   case 'save_palette':return upsert('palettes',[title(a.name),hex(a.background),hex(a.foreground),hex(a.accent)],themes.concat(posters).map(c=>c[0]))
   case 'delete_palette':return removeEntry(db.palettes,0,a.name)
   case 'save_type_style':return upsert('typeStyles',{name:title(a.name),style:{font:font(a.font),spacing:a.spacing??-.04,line:a.line??1,fx:{weight:a.weight||400,width:a.width||100}}},typeStyles.map(r=>r[0]))
   case 'delete_type_style':return removeEntry(db.typeStyles,'name',a.name)
   case 'set_favorite':{
    const set=new Set(db.stars||[])
    if(a.favorite)set.add(a.template);else set.delete(a.template)
    db.stars=[...set];return {favorites:db.stars}
   }
   default:throw Error('Bilinmeyen işlem.')
  }
 }
 function paintLayer(o,a){
  if(o.locked)requireValue(a.locked===false||Object.keys(a).every(k=>['profileId','postId','page','layerId','hidden','layerName'].includes(k)),'Katman kilitli.')
  if(a.file!==undefined){
   requireValue(o.kind==='media','Görsel katmanı seç.')
   if(a.file==='')emptyImage(o)
   else Object.assign(o,{file:media(a.file),zoom:1,panX:.5,panY:.5})
  }
  if(a.locked===false)o.locked=false
  if(a.color!==undefined)hex(a.color)
  if(a.font!==undefined)font(a.font)
  if(a.text!==undefined){
   requireValue(['text','block'].includes(o.kind),'Metin katmanı seç.')
   replaceText(o,a.text)
  }
  if(a.style)Object.assign(o,copy(requireValue(presets().find(r=>r.name===a.style),'Stil bulunamadı.').style))
  if(a.effects||a.spans){
   requireValue(o.kind==='text','Metin katmanı seç.')
   if(a.effects?.accent!==undefined)hex(a.effects.accent)
   if(a.effects?.file)media(a.effects.file)
   o.fx={accent:'#8a967f',limit:o.h,...o.fx,...a.effects}
   if(a.spans){
    for(const r of a.spans){
     requireValue(r.end<=o.text.length&&r.end>r.start,'Geçersiz metin aralığı.')
     if(r.font!==undefined)font(r.font)
     if(r.color!==undefined)hex(r.color)
    }
    o.spans=a.spans
   }
  }
  if(a.series||a.labels){
   requireValue(o.kind==='block'&&[7,8].includes(o.n)&&a.series?.length>=2,'Grafik ve en az iki değer gerekli.')
   requireValue(!a.labels||a.labels.length===a.series.length,'Etiket sayısı eşleşmiyor.')
   o.series=a.series.join(',');o.labels=a.labels||a.series.map((_,i)=>String(i+1));o.chartTitle=a.chartTitle||o.chartTitle||''
  }
  for(const k of ['hidden','layerName','strokeWidth','size','align','color','x','y','font','w','h','angle','opacity','locked','bold','shadow','radius','spacing','line','role','sub','chartTitle','mask','zoom','panX','panY'])if(a[k]!==undefined)o[k]=a[k]
 }
 function newLayer(p,a){
  const w=p.width,h=p.height
  let o
  if(a.kind==='text')o=txt(a.text||'',h*.44,w*.09,2,w*.84,w*.08)
  if(a.kind==='logo'){
   const i=logos.findIndex(r=>r[0]===a.logo)
   requireValue(i>=0,'Logo bulunamadı.');o=item('logo',0,0,w*.2,w*.2,{n:i})
  }
  if(a.kind!=='svg')requireValue(a.vectorId===undefined,'SVG kimliği yalnızca svg için kullanılabilir.')
  if(a.kind==='frame'){
   const side=Math.min(w,h)*.5
   o=item('media',0,0,side,side,{gallery:true,mask:'Dikdörtgen',radius:8})
  }
  if(a.kind==='svg'){
   const v=requireValue(db.vectors?.find(v=>v.id===a.vectorId),'SVG bulunamadı.')
   const im=images.get(v.id)
   requireValue(im?.width&&im.height&&a.file===undefined,'Geçerli bir SVG seç.')
   const k=Math.min(w,h)*(v.tab===2?.25:.13)/Math.max(im.width,im.height)
   o=item('media',0,0,im.width*k,im.height*k,{file:v.id})
  }
  if(a.kind==='media'){
   const im=requireValue(images.get(media(a.file)),'Görsel bulunamadı.'),k=Math.min(w*.65/im.width,h*.65/im.height)
   o=item('media',0,0,im.width*k,im.height*k,{file:a.file})
  }
  if(a.kind==='block'){o=block(a.block??10);scaleTree(o,Math.min(w/1080,h/600))}
  paintLayer(o,a)
  if(o.kind==='text')bounds(o,p)
  o.x=a.x??(w-o.w)/2;o.y=a.y??(h-o.h)/2
  return o
 }
 function arrange(p,s,a){
  const list=s.items.filter(o=>a.layerIds.includes(o.id))
  requireValue(list.length&&list.length===a.layerIds.length&&!list.some(o=>o.locked),'Geçersiz veya kilitli katman seçimi.')
  if(a.layerIds.length<2&&a.mode===undefined)throw Error('İki katman seç.')
  if(!a.mode){
   requireValue(!list.some(o=>o.children||o.link),'Önce grubu veya bağlantıyı çöz.')
   const x=Math.min(...list.map(o=>o.x)),y=Math.min(...list.map(o=>o.y))
   for(const o of list){o.x-=x;o.y-=y;delete o.stack}
   const group=item('group',x,y,0,0,{children:list})
   s.items=s.items.filter(o=>!list.includes(o));s.items.push(group)
   return {layerId:group.id}
  }
  for(const o of list)delete o.stack
  if(a.mode==='stack'){
   const id=uid()
   list.sort((a,b)=>a.y-b.y).forEach((o,i)=>o.stack={id,i})
  }else if(a.mode.startsWith('distribute')){
   requireValue(list.length>=3,'En az üç katman seç.')
   const x=a.mode.endsWith('X'),axis=x?'x':'y',size=x?'width':'height'
   const rows=list.map(o=>({o,r:bounds(o,p)})).sort((a,b)=>a.r[axis]-b.r[axis])
   let next=rows[0].r[axis]
   const last=rows.at(-1).r,gap=(last[axis]+last[size]-next-rows.reduce((n,t)=>n+t.r[size],0))/(rows.length-1)
   for(const {o,r} of rows){o[axis]+=next-r[axis];next+=r[size]+gap}
  }else if(a.mode!=='unstack')for(const o of list){
   const r=bounds(o,p)
   if(['left','right','centerX'].includes(a.mode))o.x+=(p.width-r.width)*(a.mode==='left'?0:a.mode==='right'?1:.5)-r.x
   else o.y+=(p.height-r.height)*(a.mode==='top'?0:a.mode==='bottom'?1:.5)-r.y
  }
 }
 function designOp(name,a,p){
  const slides=p.slides
  requireValue(slides?.length,'Tasarım yok.')
  const s=slides[a.page-1]
  if(a.page)requireValue(s,'Sayfa bulunamadı.')
  if(a.position)requireValue(a.position<=(name==='move_layer'?s.items.length:slides.length+(name==='move_slide'?0:1)),'Geçersiz sıra.')
  switch(name){
   case 'add_variation':
    slides.splice(a.page,0,coverVariant(p,s,title(a.text),a.variant-1))
    return {insertedPage:a.page+1}
   case 'delete_slide':
    requireValue(slides.length>1,'Son sayfa silinemez.')
    slides.splice(a.page-1,1);return
   case 'duplicate_slide':{
    const clone=copy(s);clone.items=clone.items.map(fresh)
    slides.splice((a.position??a.page+1)-1,0,clone);return
   }
   case 'move_slide':slides.splice(a.position-1,0,slides.splice(a.page-1,1)[0]);return
   case 'add_slide':slides.splice((a.position??slides.length+1)-1,0,compose(p,a.slide));return
   case 'edit_slide':slides[a.page-1]=compose(p,a.slide,s);return
   case 'set_layout':
    if(a.cols!==undefined)requireValue([0,6,12].includes(a.cols),'0, 6 veya 12 kolon seç.')
    p.layout={margin:64,padding:24,...p.layout}
    for(const k of ['margin','padding','cols','lines','rulers','guides'])if(a[k]!==undefined)p.layout[k]=a[k]
    requireValue(p.layout.margin+p.layout.padding<Math.min(p.width,p.height)/2,'Kenar boşluğu çok büyük.')
    return
   case 'set_style':
    for(const n of new Set(a.pages||slides.map((_,i)=>i+1))){
     const page=requireValue(slides[n-1],'Sayfa bulunamadı.')
     if(a.palette){page.colors=palette(a.palette);delete page.bg}
     if(a.background)page.bg=hex(a.background)
     if(a.foreground||a.accent){
      page.colors=copy(page.colors||p.colors)
      if(a.foreground)page.colors[2]=hex(a.foreground)
      if(a.accent)page.colors[3]=hex(a.accent)
     }
     if(a.font)for(const o of texts(page))if(!o.locked)o.font=font(a.font)
     for(const k of ['progress','grain','frame'])if(a[k]!==undefined)page[k]=a[k]
    }
    return
   case 'delete_component':
    removeEntry(p.components,'id',a.componentId)
    for(const page of slides)for(const o of walk(page.items))if(o.link===a.componentId)delete o.link
    return
   case 'add_layer':{
    const o=newLayer(p,a);s.items.push(o);return {layerId:o.id}
   }
   case 'group_layers':case 'align_layers':return arrange(p,s,a)
  }
  const root=s.items.find(o=>walk([o]).some(l=>l.id===a.layerId))
  requireValue(root,'Katman bulunamadı.')
  const o=walk([root]).find(l=>l.id===a.layerId)
  if(name==='edit_layer'){
   requireValue(root===o||!root.locked,'Grup kilitli.')
   paintLayer(o,a);return
  }
  requireValue(o===root&&!o.locked,'Kilitsiz üst katman seç.')
  switch(name){
   case 'delete_layer':removeEntry(s.items,'id',o.id);return
   case 'move_layer':s.items.splice(s.items.indexOf(o),1);s.items.splice(a.position-1,0,o);return
   case 'duplicate_layer':{
    const dup=fresh(o);dup.x+=24;dup.y+=24;delete dup.stack
    s.items.push(dup);return {layerId:dup.id}
   }
   case 'ungroup_layer':{
    requireValue(o.children&&!o.link,'Bağımsız bir grup seç.')
    const angle=o.angle*Math.PI/180
    for(const child of o.children){
     const {x,y}=child
     child.x=o.x+x*Math.cos(angle)-y*Math.sin(angle)
     child.y=o.y+x*Math.sin(angle)+y*Math.cos(angle)
     child.angle+=o.angle
    }
    s.items.splice(s.items.indexOf(o),1,...o.children);return
   }
   case 'copy_style':{
    const to=slides[a.toPage-1]?.items.find(t=>t.id===a.toLayerId)
    requireValue(to&&!to.locked&&to.kind===o.kind,'Aynı türden kilitsiz hedef seç.')
    const style=styleOf(o)
    for(const k of Object.keys(styleOf(to)))delete to[k]
    Object.assign(to,style);return
   }
   case 'create_component':{
    requireValue(!o.link,'Zaten bağlı.')
    const id=uid();o.link=id
    ;(p.components??=[]).push({id,name:title(a.name),master:o.id,source:copy(o)})
    return {componentId:id}
   }
   case 'detach_component':delete o.link;return
   default:throw Error('Bilinmeyen işlem.')
  }
 }

 function mutate(name,a){
  if(name==='save_library_item')return libraryChange(a)
  const prev=name==='create_post'?null:findPost(a.postId)
  let p,extra,duplicate=false
  if(name==='create_post'){
   const idea=a.ideaIndex===undefined?null:requireValue(db.ideas[a.ideaIndex],'Fikir bulunamadı.')
   p=base(title(a.name??idea?.name));p.caption=idea?.note||''
   plan(p,a)
   if(a.slides?.length||p.type==='Carousel'){
    setup(p)
    p.width=a.width??1080;p.height=a.height??1350
    p.slides=(a.slides?.length?a.slides:[{texts:[p.name]}]).map(s=>compose(p,s))
   }
  }else{
   p=copy(requireValue(prev,'İçerik bulunamadı.'))
   if(name==='delete_post'){
    checkName(prev,a);return removeEntry(db.posts,'id',a.postId)
   }
   if(name==='update_post')plan(p,a)
   else if(name==='unschedule_post'){p.date='';p.status=0;p.notified=false}
   else if(name==='duplicate_post'||name==='resize_post'){
    if(name==='resize_post'){
     requireValue(p.slides?.length,'Tasarım yok.')
     p=resizeProject(p,a.width,a.height)
    }
    duplicate=name==='duplicate_post'||a.asCopy!==false
    if(duplicate){
     const draft=base(title(a.name??p.name+' · Kopya'))
     Object.assign(p,{id:draft.id,name:draft.name,date:'',status:0,shared:[],notified:false})
     delete p.previousPlans
    }
   }else extra=designOp(name,a,p)
  }
  p.updated=Date.now()
  if(p.slides){
   syncComponents(p)
   for(const s of p.slides)reflow(s,p)
  }
  if(name==='create_post'&&a.ideaIndex!==undefined){
   const source=db.ideas[a.ideaIndex]
   requireValue(!ideaPost(source),'Fikir zaten bir içeriğe bağlı.')
   source.postId=p.id
  }
  if(prev&&!duplicate)Object.assign(prev,p);else db.posts.unshift(p)
  return {...summary(p),...extra}
 }
 async function run(request){
  const {name,arguments:a}=JSON.parse(request)
  const tool=requireValue(plannerTools.find(t=>t.name===name),'Bilinmeyen araç.')
  validate(tool.inputSchema,a)
  requireValue(db&&!busy&&!failed,'Kasayı aç ve bekleyen kayıt işlemlerini tamamla.')
  requireValue(workspace.mcp!==false,'MCP kapalı. Uygulama ayarlarından aç.')
  if(name==='list_profiles')return {vault,toolCount:plannerTools.length,active:profile.id,profiles:workspace.profiles.map(p=>({name:p.name,id:p.id,channels:p.channels})),platforms:networks}
  if(name==='select_profile'){
   const i=workspace.profiles.findIndex(p=>p.id===a.profileId)
   requireValue(i>=0,'Profil bulunamadı.')
   if(profile.id!==a.profileId){
    requireValue(!dialog.open&&!project,'Önce editörü ve açık pencereleri kapat.')
    await switchProfile(i)
    requireValue(profile.id===a.profileId&&!failed,'Profil değiştirilemedi.')
   }
   return {active:profile.id}
  }
  requireValue(a.profileId===profile.id,'Profil aktif değil. Önce select_profile çağır.')
  const matches=s=>shelfFold(s).includes(shelfFold(a.query||''))
  const read=scopedRead(name)
  if(read)return read
  if(name==='design_catalog')return catalog()
  if(name==='media_usage')return mediaReport(a.files)
  if(name==='list_saved_templates')return {templates:(db.savedSlides||[]).filter(s=>matches(s.name)).map(templateInfo)}
  if(name==='preview_template'){
   const t=personal(a.savedTemplateId)
   return {png:thumb({...t,slides:[copy(t.slide)]},0,760).split(',')[1]}
  }
  if(name==='list_posts'){
   validDate(a.from);validDate(a.to)
   return {posts:db.posts.filter(p=>matches(p.name+' '+p.caption)&&(!a.from||p.date>=a.from)&&(!a.to||p.date&&p.date<=a.to)).map(summary)}
  }
  if(name==='list_library')return {entries:db.ideas.map((r,index)=>({...r,index})).filter(r=>matches([r.name,r.tag,r.note].join(' ')))}
  const p=findPost(a.postId)
  if(name==='preview_variations'){
   const page=requireValue(p?.slides?.[(a.page??1)-1],'Tasarım sayfası bulunamadı.')
   const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=960
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='#f1f3ef';ctx.fillRect(0,0,1000,960)
   ctx.fillStyle='#103c31';ctx.font='bold 16px Helvetica';ctx.textAlign='center'
   const k=Math.min(230/p.width,276/p.height)
   for(let i=0;i<12;i++){
    const s=coverVariant(p,page,title(a.text),i)
    const img=new Image();img.src=thumb({...p,slides:[s]},0,Math.max(1,Math.round(k*p.width)))
    await img.decode()
    const x=i%4*250+125,y=Math.floor(i/4)*320
    ctx.drawImage(img,x-img.width/2,y+145-img.height/2)
    ctx.fillText(String(i+1),x,y+307)
   }
   return {png:canvas.toDataURL().split(',')[1]}
  }
  if(name==='inspect_post'){requireValue(p?.slides,'Tasarım bulunamadı.');return {issues:checks(copy(p)).map(([i,message])=>({page:i+1,message}))}}
  if(name==='get_post')return requireValue(p,'İçerik bulunamadı.')
  if(name==='preview_post'||name==='export_post'){
   requireValue(p?.slides?.length,'Tasarım bulunamadı.')
   const view=copy(p)
   if(name==='preview_post'){
    const i=(a.page||1)-1
    requireValue(view.slides[i],'Sayfa bulunamadı.')
    return {png:thumb(view,i,760).split(',')[1]}
   }
   const video=a.format==='mp4'
   requireValue(!video||view.slides.length>1,'Video için en az iki sayfa gerekli.')
   requireValue(view.width*view.height*view.slides.length<=80000000,'Çıktı çok büyük.')
   const path=await call('mcpExport',slug(view),video?'video':'png',offsets.join(','),profile.folder,...exportPages(view,video))
   return {path,format:a.format,pages:view.slides.length}
  }
  requireValue(!dialog.open&&!typing()&&!stage?.isDragging()&&!tr?.isTransforming(),'Düzenleme veya pencere açık. İşlemi tamamla ve tekrar dene.')
  requireValue(!project||project.id!==a.postId||!layer?.getChildren().some(n=>n.isDragging()),'Taşıma sürüyor.')
  if(name==='delete_media_batch')requireValue(!layer?.getChildren().some(n=>n.isDragging()),'Taşıma sürüyor.')
  if(name==='navigate'){
   requireValue(a.postId!==undefined||a.section!==undefined,'Bölüm veya içerik seç.')
   if(a.postId!==undefined){
    requireValue(p?.slides?.[(a.page??1)-1],'Sayfa bulunamadı.')
    if(project!==p)edit(p)
    jump((a.page??1)-1)
   }else go(a.section)
   return {section:project?2:page,postId:project?.id,page:project?idx+1:null}
  }
  if(name==='undo'||name==='redo'){
   const delta=name==='undo'?-1:1
   requireValue(p&&project===p&&historyList[pos+delta],'Bu içerik için açık düzenleme geçmişi yok.')
   undo(delta);await readyToSwitch();return summary(p)
  }
  if(profile.avatar&&[a.slide,...(a.slides||[])].some(s=>s?.assetId==='profile')){
   busy=true
   try{await shelfAvatarFile();await readyToSwitch()}finally{busy=false}
  }
  let result
  if(name==='save_template'){
   requireValue(p?.slides?.[a.page-1],'Sayfa bulunamadı.')
   result=templateInfo(storeSlideTemplate(p,a.page-1,title(a.name)))
  }else if(a.postId!==undefined||name==='create_post'||name==='save_library_item')result=mutate(name,a)
  else{
   busy=true
   try{await readyToSwitch();result=await profileOp(name,a)}finally{busy=false}
  }
  ;(workspace.mcpHistory??=[]).unshift({name,at:Date.now(),profileId:profile.id})
  workspace.mcpHistory.length=Math.min(workspace.mcpHistory.length,40)
  const pending=save()
  if(!project)go()
  else if(project.id===a.postId&&name==='delete_post'){
   historyList=[];clip=[];go(2)
  }else if(name==='save_template'){library()}
  else if((project.id===result.id&&a.postId)||(name==='delete_media_batch'&&result.affected.includes(project.id))){
   idx=Math.min(idx,project.slides.length-1);selected=[];$('.name').value=project.name
   refresh();commitMcpHistory();library()
  }else if(!a.postId){inspect();library()}
  await pending
  requireValue(!failed,'Değişiklik bellekte kaldı. Kayıt hatasını uygulamada kontrol et.')
  toast('MCP · '+name)
  return result
 }
 function commitMcpHistory(){
  historyList.splice(pos+1);historyList.push(JSON.stringify([project,idx]));pos++;lastChange=''
  if(pos>65){historyList.shift();pos--}
 }
 window.plannerMCP=async request=>{
  try{return JSON.stringify(await run(request))}
  catch(e){return JSON.stringify({error:String(e.message||e)})}
 }
})()
async function mcpSettings(){
 const config=await call('mcpConfig')
 modal('Social Planner MCP',`<div class="settings">
 <label><input type="checkbox" ${workspace.mcp!==false?'checked':''} onchange="workspace.mcp=this.checked;save()"> Yerel MCP erişimi</label>
 <p>Bu Mac’te aynı kullanıcıyla çalışan istemciler seçili kasadaki profilleri okuyup düzenleyebilir. Uygulamayı açık tut.</p>
 <textarea readonly rows="7" id="mcpSetup">${esc(config)}</textarea>
 ${btn('copy','Yapılandırmayı kopyala',"call('copyText',document.getElementById('mcpSetup').value).then(()=>this.textContent='Kopyalandı')",'outline')}
 <h3>Son düzenlemeler</h3>${(workspace.mcpHistory||[]).filter(r=>r.profileId===profile.id).slice(0,8).map(r=>`<div class="row spread">${esc(r.name)}<small>${new Date(r.at).toLocaleString('tr-TR')}</small></div>`).join('')||'<small>Henüz işlem yok.</small>'}</div>`)
}
