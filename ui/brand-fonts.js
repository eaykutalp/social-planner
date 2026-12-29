
const profileFaces=new Map()
const fontManagerButton=()=>btn('type','Fontlar','fontManager()','outline')
async function registerFace(row,bytes){
 const face=await new FontFace(row.family,bytes,{weight:'100 900'}).load()
 document.fonts.add(face)
 profileFaces.set(row.file,face)
}
async function loadBrandFonts(){
 for(const face of profileFaces.values())document.fonts.delete(face)
 profileFaces.clear()
 for(const row of db.fonts||[]){
  try{
   const data=await call('getFont',profile.folder,row.file)
   await registerFace(row,Uint8Array.from(atob(data),c=>c.charCodeAt(0)))
  }catch{toast('Font yüklenemedi: '+row.family)}
 }
}
function fontManager(){
 if(busy)return
 modal('Marka fontları',`<p>${esc(profile.name)} · Bu profile eklediğin fontlar metin düzenleyicisinde ve marka kitinde görünür.</p>
 <div class="brandFontList">${(db.fonts||[]).map((row,i)=>`<div class="brandFontPreview">
 <small class="cut">${esc(row.family)}</small>
 <div class="row spread"><span class="cut">${profileFaces.has(row.file)?'İçerik, tasarım, marka.':'Dosya yüklenemedi'}</span>${project&&profileFaces.has(row.file)?btn('check',one()?.kind==='text'?'Metne uygula':'Seriye uygula',`applyBrandFont(${i})`,'outline'):''}</div>
 </div>`).join('')}</div>
 <p id="fontError" role="alert"></p>${btn('upload','Font yükle','pickBrandFont()','primary full')}<small>TTF, OTF, WOFF veya WOFF2 · En fazla 20 MB</small>`)
 document.querySelectorAll('.brandFontPreview span').forEach((el,i)=>el.style.fontFamily=db.fonts[i].family)
}
async function pickBrandFont(){
 if(busy)return
 busy=true
 let ok=false
 try{
  const file=await call('pickFont')
  if(!file)return
  const [name,ext,data]=file
  const clean=name.replace(/[^\p{L}\p{N} -]/gu,' ').trim().slice(0,60)||'Marka'
  const row={family:clean+' · SP',file:uid()+'.'+ext}
  if(db.fonts?.some(f=>f.family===row.family))throw Error('Aynı isimli bir font kayıtlı.')
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const face=await new FontFace(row.family,bytes,{weight:'100 900'}).load()
  await call('storeFont',profile.folder,row.file,data)
  document.fonts.add(face);profileFaces.set(row.file,face)
  ;(db.fonts??=[]).push(row)
  await save()
  ok=true
 }catch(e){
  if(dialog.open&&$('#fontError'))$('#fontError').textContent='Font yüklenemedi. '+String(e.message||e)
  else toast('Font yüklenemedi.')
 }finally{busy=false}
 if(ok){
  if(project){inspect();library()}else if(page===4)renderAssets($('section'))
  if(dialog.open&&$('#fontError'))fontManager()
 }
}
function applyBrandFont(i){
 dialog.close()
 const font=db.fonts[i].family
 if(one()?.kind==='text')update('font',font,true)
 else {project.font=font;commit();refresh();library()}
}

