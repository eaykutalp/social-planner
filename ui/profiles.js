
// db always points into the active profile. Only the full vault is persisted.
let workspace,profile,dbFile,profileDraft
const brand=()=>`<div class="brand"><img src="mark.svg" alt="">Social Planner</div>`
function newProfile(name,data=null){
 const id=uid()
 const folder=(slugText(name).slice(0,56)||'profil')+'-'+id.slice(0,8)
 return {id,folder,name,avatar:'',channels:['Instagram','LinkedIn','TikTok','YouTube'],handles:{},legacy:!!data,
  data:data||{posts:[],ideas:[],media:[],kit:{font:'Helvetica Neue',colors:copy(themes[0]),logo:null}}}
}
function readWorkspace(body){
 const stored=JSON.parse(body)
 if(stored?.version>=2)return {...stored,version:3}
 const first=newProfile('Stüdyo',stored)
 return {version:3,active:first.id,profiles:[first]}
}
function startupPage(){return workspace.start===5?4:workspace.start<pages.length?workspace.start:0}
async function activateWorkspace(){
 profile=workspace.profiles.find(p=>p.id===workspace.active)
 db=profile.data;db.posts.forEach(normalizePost);resetAssets()
 dialog.close();dialog.innerHTML='';profileDraft=null;planDraft=null
 destroyStage();project=null;W=1080;H=1350;focusDate=new Date();week=false;clip=[];pickedStyle=null;historyList=[];onlyStars=false
 $('#upload').value=''
 for(const key of images.keys())if(!key.startsWith('logo'))images.delete(key)
 main.innerHTML='<div class="welcome"><p>Profil açılıyor…</p></div>'
 for(const s of db.savedSlides||[])s.id??=uid()
 await loadBrandFonts()
 await Promise.all((db.vectors||[]).map(v=>load(v.id,vectorSource(v.svg)).catch(()=>toast('SVG açılamadı'))))
 // Library removal must not break independent saved templates, ideas or brand assets.
 const files=new Set(db.media)
 const keep=id=>{if(typeof id==='string'&&id.endsWith('.png'))files.add(id)}
 for(const r of db.assets||[])keep(r.file)
 for(const r of db.ideas)keep(r.photo)
 for(const r of db.typeStyles||[])keep(r.style?.fx?.file)
 keep(db.kit.logo)
 for(const s of db.savedSlides||[])for(const o of walk(s.slide.items)){keep(o.file);keep(o.fx?.file)}
 await Promise.all([...files].map(async id=>{
  try{await load(id,'data:image/png;base64,'+await call('get',id,profile.folder,profile.legacy?'legacy':'current'))}
  catch{toast('Eksik medya: '+id)}
 }))
 kanban=false;go(startupPage());syncAlerts()
}
async function readyToSwitch(){
 await writing
 if(failed)throw Error('Önce mevcut kaydı tekrar dene.')
}
async function switchProfile(index){
 if(busy)return
 const next=workspace.profiles[index]
 if(next===profile)return dialog.close()
 busy=true
 try{
  await readyToSwitch()
  workspace.active=next.id
  await activateWorkspace()
  await save()
 }catch(e){dialog.close();toast(String(e))}
 finally{busy=false}
}
function avatar(p,size=34){
 const initials=p.name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toLocaleUpperCase('tr-TR')
 const tile=p.avatar?.startsWith('data:image/png;base64,')?`<img src="${esc(p.avatar)}" alt="">`:esc(initials||'SP')
 return `<span class="avatar" style="--size:${size}px">${tile}</span>`
}
function profilesMenu(){
 modal('Profiller',`<p>Her profilin kendi takvimi, tasarımları ve marka ayarları var.</p>
 <div class="profile-list">${workspace.profiles.map((p,i)=>`<div class="row ${profile===p?'current':''}">
 <button class="grow" onclick="switchProfile(${i})">${avatar(p,38)}<span class="grow cut">${esc(p.name)}<small>${p.data.posts.length} içerik · ${p.data.ideas.length} fikir</small></span>${profile===p?icon('check'):''}</button>
 ${btn('pencil','',`profileForm(${i})`,'','Profili düzenle')}</div>`).join('')}</div>
 ${btn('plus','Profil ekle','profileForm()','primary full addProfile')}`)
}
async function logoUpload(input){
 const f=input.files[0],target=profileDraft
 if(!f||busy)return
 const src=URL.createObjectURL(f),img=new Image()
 busy=true
 const submit=$('#profileSave')
 submit.disabled=true
 try{
  img.src=src;await img.decode()
  const c=document.createElement('canvas');c.width=c.height=192
  const r=192/Math.max(img.naturalWidth,img.naturalHeight),w=img.naturalWidth*r,h=img.naturalHeight*r
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,192,192);ctx.drawImage(img,(192-w)/2,(192-h)/2,w,h)
  target.avatar=c.toDataURL('image/png')
  if(target===profileDraft)updateAvatar()
 }catch{if($('#profileError'))$('#profileError').textContent='Görsel açılamadı. Başka bir dosya dene.'}
 finally{URL.revokeObjectURL(src);busy=false;submit.disabled=false;input.value=''}
}
function updateAvatar(){
 $('#avatarPreview').innerHTML=avatar({name:$('#profileName').value,avatar:profileDraft.avatar},55)
 $('#removeAvatar').hidden=!profileDraft.avatar
}
function profileForm(i=-1){
 const p=workspace.profiles[i]||newProfile('')
 profileDraft={index:i,avatar:p.avatar}
 modal(i>=0?'Profili düzenle':'Yeni profil',`
 <form id="profileForm" onsubmit="event.preventDefault();storeProfile()">
 <div class="row logoRow"><div id="avatarPreview"></div>
 <input type="file" hidden id="avatarFile" accept="image/*" onchange="logoUpload(this)">
 <button type="button" class="outline" onclick="$('#avatarFile').click()">${icon('upload')} Logo yükle</button>
 <button type="button" id="removeAvatar" onclick="profileDraft.avatar='';updateAvatar()">Kaldır</button></div>
 ${field('Profil veya marka adı',`<input required maxlength="80" id="profileName" placeholder="Stüdyo" value="${esc(p.name)}" oninput="updateAvatar()">`)}
 <h3 class="formSub">Paylaşım kutuları</h3><p>Takvim kartlarında görmek istediğin platformları seç.</p>
 <div class="profileNets">${networks.map((net,j)=>`<label class="row"><input type="checkbox" data-net="${j}" ${p.channels.includes(net)?'checked':''}>${networkIcon(net)}${net}</label>`).join('')}</div>
 <p id="profileError" role="alert"></p><small>Bu yerel profil için şifre veya sosyal medya girişi gerekmez.</small>
 <div class="row spread"><button type="button" onclick="profilesMenu()">Geri</button>
 <button id="profileSave" class="primary">${i<0?'Profili oluştur':'Değişiklikleri kaydet'}</button></div></form>`)
 updateAvatar()
 if(i<0)$('#profileName').focus()
}
async function storeProfile(){
 if(busy)return
 const name=$('#profileName').value.trim()
 const channels=[...document.querySelectorAll('[data-net]:checked')].map(el=>networks[+el.dataset.net])
 if(!name||!channels.length){$('#profileError').textContent='Bir ad gir ve en az bir platform seç.';return}
 const {index,avatar}=profileDraft
 const p=index<0?newProfile(name):workspace.profiles[index]
 Object.assign(p,{name,avatar,channels})
 if(index<0){
  workspace.profiles.push(p)
  await switchProfile(workspace.profiles.length-1)
 }else{
  dialog.close();go();await save()
 }
}
function sidebar(p){
 return `<header>${brand()}
 <button class="find" onclick="quickSearch()">${icon('search')} Hızlı erişim <kbd>⌘ K</kbd></button>
 <nav>${pages.map((x,i)=>(i===0?'<small>Çalışma alanı</small>':i===4?'<small>Kaynaklar</small>':'')+btn(pageIcons[i],x,`go(${i})`,p===i?'active':'')).join('')}</nav>
 <div class="row account">
 <button class="profilePick" onclick="profilesMenu()" title="Profil değiştir">${avatar(profile,28)}
 <span class="grow cut">${esc(profile.name)}</span>${icon('chevrons-up-down')}</button>
 ${btn('settings','','appSettings()','','Uygulama ayarları')}</div></header>`
}
