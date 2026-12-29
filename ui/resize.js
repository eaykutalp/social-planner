// Pixel-space transforms are independent of the editor zoom and of Konva's stage.
const resizePresets = [
 ['Dikey gönderi', '4:5', 1080, 1350],
 ['Kare gönderi', '1:1', 1080, 1080],
 ['Story / Reels', '9:16', 1080, 1920],
 ['Yatay video', '16:9', 1920, 1080],
 ['LinkedIn', '1,91:1', 1200, 627]
]

function resizeSlide(slide, fromW, fromH, toW, toH) {
 const out = structuredClone(slide)
 const sx = toW/fromW, sy = toH/fromH
 if (sx===1 && sy===1) return out
 let factor = Math.min(sx,sy)
 let dx = (toW-fromW*factor)/2, dy = (toH-fromH*factor)/2
 const isBackdrop = o=>o.kind==='block' && o.n===10 && !o.angle &&
   o.x<=0 && o.y<=0 && o.x+o.w>=fromW && o.y+o.h>=fromH

 // Compute tight bounds in canvas coordinates, including rotated nested groups.
 // A group has zero stored width and height. Measure its leaves instead.
 let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity
 function measure(o, px=0, py=0, rotation=0) {
  const x=px+o.x*Math.cos(rotation)-o.y*Math.sin(rotation)
  const y=py+o.x*Math.sin(rotation)+o.y*Math.cos(rotation)
  const angle=rotation+(o.angle||0)*Math.PI/180
  if (o.kind==='group') {
   for (const child of o.children) measure(child,x,y,angle)
   return
  }
  // Freshly inserted multiline templates may not have been drawn yet.
  const h = o.kind==='text' ? Math.max(o.h||0,o.size*(o.line||1)*(o.text||'').split('\n').length) : o.h
  const cos=Math.cos(angle), sin=Math.sin(angle)
  for (const u of [0,o.w]) for (const v of [0,h]) {
   const ax=x+u*cos-v*sin, ay=y+u*sin+v*cos
   left=Math.min(left,ax); right=Math.max(right,ax)
   top=Math.min(top,ay); bottom=Math.max(bottom,ay)
  }
 }
 {
  for (const o of out.items) if (!isBackdrop(o)) measure(o)
  if (right>left && bottom>top) {
   const padX=toW*.05, padY=toH*(toH>toW*1.55 ? .1 : .08)
   factor=Math.min(Math.max(sx,sy), (toW-2*padX)/(right-left), (toH-2*padY)/(bottom-top))
   dx=(toW-(left+right)*factor)/2
   dy=(toH-(top+bottom)*factor)/2
  }
 }
 function scaleObject(o,xOffset=0,yOffset=0) {
  o.x=o.x*factor+xOffset
  o.y=o.y*factor+yOffset
  o.w*=factor
  o.h*=factor
  if (o.kind==='text'){scaleExtras(o,factor);o.size*=factor}
  if (o.radius!=null) o.radius*=factor
  if (o.children) for (const child of o.children) scaleObject(child)
 }
 for (const o of out.items) {
  if (isBackdrop(o)) {
   o.x*=sx; o.w*=sx; o.y*=sy; o.h*=sy
   if (o.radius!=null) o.radius*=Math.min(sx,sy)
  } else scaleObject(o,dx,dy)
 }
 return out
}

function resizeProject(p,width,height) {
 const {slides,...metadata}=p
 const resized={...structuredClone(metadata), width, height,
  slides:slides.map(s=>resizeSlide(s,p.width||1080,p.height||1350,width,height))}
 const k=Math.min(width/(p.width||1080),height/(p.height||1350))
 for(const c of resized.components||[]){
  const master=resized.slides.flatMap(s=>s.items).find(o=>o.id===c.master)
  if(master)c.source=copy(master)
  else{scaleTree(c.source,k);c.source.x*=k;c.source.y*=k}
 }
 if(resized.layout)for(const key of ['margin','padding'])resized.layout[key]*=k
 return resized
}

let resizeDialog
function openResize(creating=false) {
 if ((!creating&&!project)||busy) return
 const start=creating||project.width===1080 && project.height===1920 ? 0 : 2
 resizeDialog={index:creating?0:idx,creating,preset:start}
 modal(creating?'İçerik boyutu seç':'Magic Resize',`
  <div id="resizePanel">
   <p class="cut">${creating?'Hazır bir boyut seç veya kendi ölçülerini gir.':`${esc(project.name)} · ${project.width||1080} × ${project.height||1350} px · ${project.slides.length} sayfa`}</p>
   <div class="resizeBody">
    <div>
     <div class="resizeList">${resizePresets.map(([name,ratio,w,h],i)=>
      `<button class="resizeOption" onclick="selectResizePreset(${i})" aria-pressed="false">
       <span class="resizeGlyph"><i style="width:${22*w/Math.max(w,h)}px;height:${22*h/Math.max(w,h)}px"></i></span>
       <span>${name}<small>${w} × ${h} px</small></span>
       <small>${ratio}</small>
      </button>`).join('')}</div>
     <div class="resizeCustom">
      ${field('Genişlik (px)','<input id="resizeW" type="number" min="256" max="4096" oninput="customResize()">')}
      <button onclick="swapResize()" title="Ölçüleri değiştir" aria-label="Ölçüleri değiştir">${icon('arrow-left-right')}</button>
      ${field('Yükseklik (px)','<input id="resizeH" type="number" min="256" max="4096" oninput="customResize()">')}
     </div>
    </div>
    <div class="resizeView">
     <div id="resizeStage"><img id="resizePreview" alt="Yeni ölçüde sayfa önizlemesi"><p role="alert" id="resizeError" hidden></p></div>
     <div class="resizePager" ${creating?'style="display:none"':''}>
      <button id="resizePrev" onclick="resizePage(-1)" aria-label="Önceki sayfa">${icon('chevron-left')}</button>
      <span id="resizeCount"></span>
      <button id="resizeNext" onclick="resizePage(1)" aria-label="Sonraki sayfa">${icon('chevron-right')}</button>
     </div>
    </div>
   </div>
   <div class="resizeActions">
    <small>${creating?'':'Yeni kopya, takvime eklenmeden taslak olarak açılır.'}</small>
    <button id="resizeApply" ${creating?'style="display:none"':''} class="outline" onclick="applyResize(false)">Tümüne uygula</button>
    <button id="resizeCopy" class="primary" onclick="applyResize(true)">${creating?'İçerik oluştur':icon('copy')+' Kopya oluştur'}</button>
   </div>
  </div>`)
 selectResizePreset(start)
}
function selectResizePreset(i) {
 const [, ,w,h]=resizePresets[i]
 $('#resizeW').value=w; $('#resizeH').value=h
 customResize()
}
function swapResize() {
 const w=$('#resizeW'),h=$('#resizeH')
 ;[w.value,h.value]=[h.value,w.value]
 customResize()
}
function customResize() {
 const m=resizeDialog
 m.width=Number($('#resizeW').value)
 m.height=Number($('#resizeH').value)
 m.preset=resizePresets.findIndex(([, ,w,h])=>m.width===w && m.height===h)
 document.querySelectorAll('.resizeOption').forEach((button,i)=>button.setAttribute('aria-pressed',i===m.preset))
 resizePreviewPage()
}
function resizePage(step) {
 resizeDialog.index=Math.min(project.slides.length-1,Math.max(0,resizeDialog.index+step))
 resizePreviewPage()
}
function resizePreviewPage() {
 const {width,height,index,creating}=resizeDialog
 const valid=[width,height].every(n=>Number.isInteger(n)&&n>=256&&n<=4096)
 $('#resizeApply').disabled=!valid||creating||(width===(project.width||1080)&&height===(project.height||1350))
 $('#resizeCopy').disabled=!valid
 $('#resizeError').hidden=valid
 $('#resizePreview').hidden=!valid
 if (!valid) {
  $('#resizeError').textContent='Her iki ölçü için 256–4096 arasında bir tam sayı gir.'
  return
 }
 if (creating) {
  const label=resizePresets[resizeDialog.preset]?.[1]||width+' × '+height
  const size=Math.min(height*.18,width/(label.length*.75))
  $('#resizePreview').src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/><text x="50%" y="50%" dy=".35em" text-anchor="middle" font-family="Helvetica Neue, sans-serif" font-weight="500" font-size="${size}" fill="#234738">${label}</text></svg>`)
  return
 }
 $('#resizeCount').textContent=(index+1)+' / '+project.slides.length
 $('#resizePrev').disabled=index===0
 $('#resizeNext').disabled=index===project.slides.length-1
 // Render one lightweight bitmap. Preserve the page index for its progress bar.
 const s=resizeSlide(project.slides[index],project.width||1080,project.height||1350,width,height)
 const slides=project.slides.slice()
 slides[index]=s
 const previewWidth=Math.round(720*width/Math.max(width,height))
 $('#resizePreview').src=thumb({...project,slides,width,height},index,previewWidth)
}
function applyResize(asCopy) {
 if (busy||(!resizeDialog.creating&&!project)||$(asCopy?'#resizeCopy':'#resizeApply').disabled) return
 const {width,height,creating,preset}=resizeDialog
 if (creating) {
  dialog.close()
  const draft=base('Yeni içerik')
  setup(draft)
  Object.assign(draft,{width,height,slides:[template(12)]})
  db.posts.unshift(draft)
  edit(draft)
  save()
  return
 }
 const resized=resizeProject(project,width,height)
 dialog.close()
 if (asCopy) {
  const suffix=preset>=0?resizePresets[preset][0]:width+' × '+height
  const name=project.name+' · '+suffix
  let title=name
  for (let n=2;db.posts.some(p=>p.name===title);n++) title=name+' '+n
  const draft=base(title)
  Object.assign(draft,{slides:resized.slides,colors:resized.colors,font:resized.font,progress:resized.progress,
   components:resized.components,layout:resized.layout,width,height,caption:project.caption||''})
  db.posts.unshift(draft)
  edit(draft)
  save()
  toast('Yeni boyutta bir taslak oluşturuldu.')
 } else {
  Object.assign(project,resized)
  selected=[]
  refresh()
  library()
  commit()
  toast('Tüm sayfalar '+width+' × '+height+' px oldu.')
 }
}
