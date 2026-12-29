// Shared rendering primitives for editor, thumbnails and full-size export.
const walk=objects=>objects.flatMap(o=>[o,...walk(o.children||[])])
const ranges=(label,key,v,min,max,step=1)=>field(label,`<input id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${v}">`)
const tick=(id,title,on=false)=>`<label><input type="checkbox" id="${id}" ${on?'checked':''}> ${title}</label>`
function finishPro(){dialog.close();syncComponents();refresh();commit()}
function styleOf(o){
 const style={}
 for(const k of ['font','bold','size','spacing','line','align','color','opacity','shadow','radius','strokeWidth','fx'])
  if(k in o)style[k]=copy(o[k])
 return style
}
let pickedStyle
function picker(paste){
 if(!paste){
  if(!one())return toast('Önce bir öğe seç.')
  pickedStyle={kind:one().kind,style:styleOf(one())}
  return toast('Stil kopyalandı.')
 }
 const list=sel().filter(o=>!o.locked&&o.kind===pickedStyle?.kind)
 if(!list.length)return toast('Aynı türden bir öğe seç ve önce stilini kopyala.')
 for(const o of list){
  for(const key of Object.keys(styleOf(o)))delete o[key]
  Object.assign(o,copy(pickedStyle.style))
 }
 refresh();commit()
}
function cropBox(im,w,h,o){
 const k=Math.max(w/im.width,h/im.height)*(o.zoom||1)
 return {x:(im.width-w/k)*(o.panX??.5),y:(im.height-h/k)*(o.panY??.5),width:w/k,height:h/k}
}
function maskImage(g,im,o){
 const {w,h}=o
 if(o.mask==='Oval')g.clipFunc(c=>{c.beginPath();c.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2)})
 if(o.mask==='Elmas')g.clipFunc(c=>{c.beginPath();c.moveTo(w/2,0);c.lineTo(w,h/2);c.lineTo(w/2,h);c.lineTo(0,h/2);c.closePath()})
 g.add(new Konva.Image({image:im,width:w,height:h,crop:cropBox(im,w,h,o),cornerRadius:o.mask==='Yuvarlak'?Math.min(w,h)*.17:(o.radius||0)}))
}
function imageControls(f){
 return ranges('Yakınlaştır','zoom',f.zoom||1,1,5,.05)+ranges('Yatay konum','panX',f.panX??.5,0,1,.01)+ranges('Dikey konum','panY',f.panY??.5,0,1,.01)
}
function imageValues(){
 return {zoom:+$('#zoom').value,panX:+$('#panX').value,panY:+$('#panY').value}
}
function cropEditor(){
 const draft=copy(one())
 livePanel('Görsel maskesi',draft,field('Şekil',`<select id="mask">${options(['Dikdörtgen','Yuvarlak','Oval','Elmas'],draft.mask)}</select>`)+imageControls(draft),()=>Object.assign(draft,imageValues(),{mask:$('#mask').value}))
}
function livePanel(title,draft,controls,read){
 const s=slide(),target=one()
 modal(title,`<div class="proEditor"><div><img id="livePreview"></div><div class="proControls">${controls}</div></div><div class="row spread">${btn('','Vazgeç','dialog.close()','outline')}<button class="primary" id="liveApply">Uygula</button></div>`)
 function render(){
  read()
  const page={...s,items:s.items.map(o=>o===target?draft:o)}
  const slides=project.slides.slice();slides[idx]=page
  $('#livePreview').src=thumb({...project,slides},idx,620)
 }
 $('.proControls').oninput=render
 $('.proControls').onchange=render
 $('#liveApply').onclick=()=>{read();Object.assign(target,draft);finishPro()}
 render()
}
const measureCtx=document.createElement('canvas').getContext('2d')
function advancedText(g,o,p,ink){
 const fx=o.fx||{},ctx=measureCtx
 const stretch=(fx.width||100)/100
 function layout(factor){
  let row=[],rows=[],w=0
  function flush(){while(row.length&&!row.at(-1).ch.trim())w-=row.pop().width;rows.push({row,w,h:Math.max(o.size*factor,...row.map(a=>a.size))*o.line});row=[];w=0}
  const tokens=[...o.text.matchAll(/\n|[^\S\n]+|[^\s]+/gu)]
  for(const token of tokens){
   if(token[0]==='\n'){flush();continue}
   let ix=token.index
   const chars=Array.from(token[0],ch=>{
    const span=o.spans?.findLast(s=>ix>=s.start&&ix<s.end)
    const size=(span?.size||o.size)*factor
    const font=`${span?.weight||fx.weight||(o.bold?700:400)} ${size}px "${span?.font||o.font||p.font}"`
    ctx.font=font
    const width=(ctx.measureText(ch).width+size*o.spacing)*stretch
    const color=span?.color||(o.highlight&&ix>=o.highlight[0]&&ix<o.highlight[1]?o.highlight[2]:null)
    ix+=ch.length
    return {ch,font,width,color,size}
   })
   const total=chars.reduce((s,a)=>s+a.width,0)
   if(!token[0].trim()&&row.length&&w+total>o.w)continue
   if(row.length&&w+total>o.w){flush();if(!token[0].trim())continue}
   for(const a of chars){if(w+a.width>o.w&&row.length)flush();row.push(a);w+=a.width}
  }
  flush()
  return rows
 }
 let f=1,lines=layout(f)
 const height=()=>lines.reduce((sum,l)=>sum+l.h,0)
 while(fx.auto&&height()>fx.limit&&f>.06){f*=.96;lines=layout(f)}
 o.h=height()
 const shape=new Konva.Shape({width:o.w,height:o.h,hitFunc(c,s){c.beginPath();c.rect(0,0,o.w,o.h);c.fillStrokeShape(s)},fill:ink,sceneFunc(c){
  const b=c._context
  b.save()
  let fill=ink
  if(fx.gradient){fill=b.createLinearGradient(0,0,o.w,o.h);fill.addColorStop(0,ink);fill.addColorStop(1,fx.accent)}
  const im=images.get(fx.file)
  if(im){
   const r=cropBox(im,o.w,o.h,fx)
   fill=b.createPattern(im,'no-repeat')
   fill.setTransform(new DOMMatrix().scale(o.w/r.width,o.h/r.height).translate(-r.x,-r.y))
  }
  let y=0
  for(const line of lines){
   let x=(o.w-line.w)*(o.align==='center'?.5:o.align==='right'?1:0)
   if(fx.optical&&/^[“‘"«.,]/.test(line.row[0]?.ch))x-=line.row[0].width*.55
   if(fx.mark){b.fillStyle=fx.accent;b.fillRect(x,y+line.h*.48,line.w,line.h*.45)}
   if(fx.underline){b.fillStyle=ink;b.fillRect(x,y+line.h*.95,line.w,line.h*.045)}
   for(const a of line.row){
    b.save();b.translate(x,y+line.h*.52);b.scale(stretch,1)
    b.font=a.font;b.textBaseline='middle';b.fillStyle=a.color||fill
    if(fx.offset){b.save();b.fillStyle=fx.accent;b.fillText(a.ch,a.size*.045,a.size*.045);b.restore()}
    if(fx.glow){b.shadowColor=fx.accent;b.shadowBlur=a.size*.14}
    if(fx.stroke){b.strokeStyle=fx.hollow?ink:fx.accent;b.lineWidth=a.size*fx.stroke/100;b.strokeText(a.ch,0,0)}
    if(!fx.hollow){
     if(im&&!a.color){b.save();b.fillStyle=ink;b.fillText(a.ch,0,0);b.restore()}
     b.fillText(a.ch,0,0)
    }
    b.restore();x+=a.width
   }
   y+=line.h
  }
  b.restore()
 }})
 g.add(shape)
 if(fx.blur||fx.noise){
  shape.cache({pixelRatio:Math.min(1,3000/Math.max(o.w,o.h)),offset:Math.ceil((fx.blur||0)*3)})
  shape.filters([...(fx.blur?[Konva.Filters.Blur]:[]),...(fx.noise?[grainFilter]:[])])
  shape.blurRadius(fx.blur||0)
 }
}
function grainFilter(data){
 let seed=43
 for(let i=0;i<data.data.length;i+=4){
  seed=(seed*16807)%2147483647
  const v=seed%71-35
  for(let j=0;j<3;j++)data.data[i+j]+=v
 }
}
const typeStyles=[
 ['Swiss Minimal','Helvetica Neue',500,-.055,1],['Editorial','Georgia',400,-.035,1.1],
 ['Brutalist','Archivo Black',900,-.07,.94],['Luxury','Didot',400,.08,1.15],
 ['Tech','Menlo',500,-.04,1.08],['Bold Contrast','Avenir Next',800,-.06,1],
 ['Magazine','Palatino',700,-.045,.98]]
const presets=()=>typeStyles.map(([name,font,weight,spacing,line])=>({name,style:{font,spacing,line,fx:{weight}}})).concat(db.typeStyles||[])
function typography(){
 const d=copy(one()),f=d.fx||{},t=$('#content'),start=t.selectionStart,end=t.selectionEnd
 const checks={gradient:'Degrade',hollow:'İçi boş',mark:'Marker',underline:'Alt çizgi',glow:'Parlama',offset:'Ofset',noise:'Gren',auto:'Alana sığdır',optical:'Optik hizalama'}
 const controls=`<div class="typeGrid">${presets().map((r,i)=>`<button data-preset="${i}" style="font-family:${esc(r.style.font)}">${esc(r.name)}</button>`).join('')}</div>
 <div class="row"><input id="typeName" placeholder="Ön ayar adı"><button id="typeSave" class="outline">Kaydet</button></div>
 <div class="row">${field('Font',fontSelect(d.font||project.font,''))}${field('Harf biçimi','<select id="casing"><option>Özgün</option><option>BÜYÜK</option><option>küçük</option><option>Baş Harfler</option></select>')}</div>
 <div class="row">${field('Boyut',`<input type="number" min="6" max="900" id="pt" value="${d.size}">`)}${field('Renk',`<input id="typeColor" type="color" value="${currentColors()[d.color]||d.color||'#101010'}">`)}</div>
 ${ranges('Ağırlık · fontun desteklediği aralık','weight',f.weight||(d.bold?700:400),100,900,1)}
 ${ranges('Genişlik (%)','width',f.width||100,50,180)}
 ${start!==end?tick('wordOnly','Font, boyut, ağırlık ve rengi sadece seçime uygula',true):'<small>Kelime stili için önce sağ panelde metin seç.</small>'}
 <button id="clearSpans">Kelime stillerini temizle</button><hr>
 ${field('Efekt rengi',`<input id="accent" type="color" value="${f.accent||currentColors()[3]}">`)}
 ${ranges('Kontur (%)','stroke',f.stroke||0,0,10,.25)}${ranges('Bulanıklık','blur',f.blur||0,0,24)}
 <div class="checkGrid">${Object.entries(checks).map(([k,v])=>tick(k,v,f[k])).join('')}${tick('fxShadow','Gölge',d.shadow)}</div>
 ${field('Sığdırma yüksekliği (px)',`<input type="number" id="limit" value="${Math.round(f.limit||d.h)}">`)}
 ${field('Metne görsel doldur',`<select id="fillFile"><option value="">Görsel yok</option>${db.media.map((id,i)=>`<option value="${esc(id)}" ${id===f.file?'selected':''}>${esc(db.mediaNames?.[id]||'Görsel '+(i+1))}</option>`).join('')}</select>`)}
 <div id="mediaPan">${imageControls(f)}</div>`
 const initial=copy(d),raw=d.text
 let spans=copy(d.spans||[])
 livePanel('Tipografi stüdyosu',d,controls,()=>{
  const font=$('.proControls select').value,size=Math.max(6,Math.min(900,+$('#pt').value)),weight=+$('#weight').value,color=$('#typeColor').value
  d.text=[raw,raw.toLocaleUpperCase('tr'),raw.toLocaleLowerCase('tr'),raw.replace(/(^|\s)\S/gu,t=>t.toLocaleUpperCase('tr'))][$('#casing').selectedIndex]
  d.fx={...imageValues(),file:$('#fillFile').value,width:+$('#width').value,limit:Math.max(10,+$('#limit').value),accent:$('#accent').value,stroke:+$('#stroke').value,blur:+$('#blur').value}
  $('#mediaPan').hidden=!d.fx.file
  for(const k in checks)d.fx[k]=$('#'+k).checked
  if(d.fx.hollow&&!d.fx.stroke)d.fx.stroke=1
  d.shadow=$('#fxShadow').checked;d.spans=copy(spans)
  if($('#wordOnly')?.checked){
   Object.assign(d,{font:initial.font,size:initial.size,color:initial.color})
   d.fx.weight=f.weight|| (initial.bold?700:400)
   d.spans.push({start,end,font,size,weight,color})
  }else{
   Object.assign(d,{font,size,color:color===currentColors()[initial.color]?initial.color:color})
   d.fx.weight=weight
  }
 })
 const render=()=>$('.proControls').oninput()
 $('#clearSpans').onclick=()=>{spans=[];if($('#wordOnly'))$('#wordOnly').checked=false;render()}
 for(const b of dialog.querySelectorAll('[data-preset]'))b.onclick=()=>{
  const s=presets()[+b.dataset.preset].style
  $('.proControls select').value=s.font;$('#weight').value=s.fx.weight
  d.line=s.line;d.spacing=s.spacing;$('#width').value=s.fx.width||100;for(const n of [$('#width'),$('#weight')])n.dispatchEvent(new Event('input'))
  render()
 }
 $('#typeSave').onclick=()=>{
  const name=$('#typeName').value.trim()
  if(!name)return $('#typeName').focus()
  ;(db.typeStyles??=[]).push({name,style:{font:$('.proControls select').value,spacing:d.spacing,line:d.line,fx:{weight:+$('#weight').value,width:+$('#width').value}}})
  save();$('#typeSave').textContent='Kaydedildi'
 }
}
function proMenu(){
 const actions=[['type','Tipografi','startType()'],['component','Bileşenler','components()'],['globe','Global stil','globalStyle()'],['palette','Renk stüdyosu','colorLab()'],['grid-3x3','Yerleşim','layoutLab()'],['shuffle','12 varyasyon','variations()'],['instagram','Instagram','instagram(idx)'],['list-checks','Çıktı kontrolü','audit()'],['copy','Stili kopyala','dialog.close();picker(false)'],['clipboard','Stili yapıştır','dialog.close();picker(true)']]
 modal('Tasarım araçları',`<div class="actionGrid">${actions.map(([i,t,a])=>btn(i,t,a,'outline')).join('')}</div>`)
}
function editPart(i){
 const g=one(),part=g.children[i]
 modal('Bileşen içeriği',field('Metin',`<textarea id="partText">${esc(part.text)}</textarea>`)+field('Font',fontSelect(part.font||project.font,''))+`<button class="primary" id="partSave">Kaydet</button>`)
 $('#partSave').onclick=()=>{
  part.text=$('#partText').value;part.font=dialog.querySelector('select').value
  delete part.spans;delete part.highlight;finishPro()
 }
}
function startType(){
 if(one()?.kind!=='text'||one().locked||sel().length!==1){dialog.close();insert(1,0)}
 typography()
}
function components(){
 modal('Bileşenler',`<p>Seçili öğeyi veya grubu bu projede kullan. Ana öğede yaptığın değişiklikler diğer sayfalara yansır.</p>
 ${one()&&!one().link?`<div class="row"><input id="componentName" placeholder="Bileşen adı">${btn('plus','Oluştur','makeComponent()','primary')}</div>`:''}
 ${one()?.link?btn('unlink','Seçimin bağlantısını kopar','unlinkComponent()','outline full'):''}
 ${one()?.children?.map((a,i)=>a.kind==='text'?btn('pencil',esc(a.text.slice(0,25)),`editPart(${i})`,'full'):'').join('')||''}
 <div class="agenda">${(project.components||[]).map((r,i)=>`<button onclick="placeComponent(${i})">${icon('component')}<span class="grow cut">${esc(r.name)}</span>${icon('plus')}</button>`).join('')||'<p>Başlamak için tuvalden öğe seç.</p>'}</div>`)
}
function makeComponent(){
 const name=$('#componentName').value.trim()
 if(!name)return $('#componentName').focus()
 if(sel().some(o=>o.link||o.locked||sel().length>1&&o.children))return $('#componentName').setCustomValidity('Bağımsız ve kilitsiz öğeler seç.'),$('#componentName').reportValidity()
 if(sel().length>1)groupItems()
 const o=one(),id=uid()
 o.link=id
 ;(project.components??=[]).push({id,name,master:o.id,source:copy(o)})
 finishPro()
}
function fresh(o){
 const c=copy(o)
 for(const a of walk([c]))a.id=uid()
 return c
}
function placeComponent(i){
 const o=fresh(project.components[i].source)
 items().push(o);selected=[o.id];finishPro()
}
function unlinkComponent(){
 delete one().link;finishPro()
}
function syncComponents(target=project){
 for(const c of target.components||[]){
  const all=target.slides.flatMap(s=>s.items).filter(o=>o.link===c.id)
  const master=all.find(o=>o.id===c.master)||all[0]
  if(!master)continue
  c.master=master.id
  const comparable=({x,y,angle,locked,hidden,layerName,...props})=>JSON.stringify(props)
  if(comparable(master)===comparable(c.source)){c.source=copy(master);continue}
  c.source=copy(master)
  for(const o of all)if(o!==master){
   const {id,x,y,angle,locked,hidden,layerName}=o
   for(const k of Object.keys(o))delete o[k]
   Object.assign(o,fresh(master),{id,x,y,angle,locked,hidden,layerName})
  }
 }
}
function globalStyle(){
 const fonts=['Başlık','Alt başlık','Gövde']
 modal('Global stil',`<p>Yalnızca işaretli ayarlar uygulanır. Hariç tutulan sayfalarla ortak bileşenler, seçili sayfalarda bağımsızlaşır.</p>
 ${fonts.map((v,i)=>`<div class="row globalRow">${tick('font'+i,v)}${fontSelect(project.font,'')}</div>`).join('')}
 <div class="row globalRow">${tick('gc','Renkler')}${currentColors().slice(1).map((v,i)=>`<input type="color" id="gc${i}" value="${v}">`).join('')}</div>
 ${[['grain','Gren',0,.9,.01],['radius','Köşe',24,500,1],['margin','Kenar boşluğu',50,Math.floor(Math.min(W,H)*.42),1]].map(([k,v,n,m,s])=>`<div class="row globalRow">${tick('g'+k,v)}${ranges('',k,n,0,m,s)}</div>`).join('')}
 <div class="row globalRow">${tick('gp','İlerleme')}<select id="gpValue">${options(['Göster','Gizle'],'')}</select></div>
 <div class="row globalRow">${tick('gs','Logo / imza')}<select id="gsValue">${(project.components||[]).map((r,i)=>`<option value="${i}">${esc(r.name)}</option>`).join('')||'<option value="">Önce bileşen oluştur</option>'}</select></div>
 <h3>Sayfalar</h3><div class="pageChecks">${project.slides.map((s,i)=>tick('page'+i,i+1,!s.exclude)).join('')}</div>
 ${btn('check','Uygula','applyGlobal()','primary full')}`)
}
function bounds(o,p=project){
 const n=build(o,p),r=n.getClientRect();n.destroy();return r
}
function applyGlobal(){
 const excludedLinks=new Set(project.slides.flatMap((s,i)=>$('#page'+i).checked?[]:s.items.map(o=>o.link).filter(Boolean)))
 const changesItems=['font0','font1','font2','gc','gradius','gmargin'].some(k=>$('#'+k).checked)
 project.slides.forEach((s,i)=>{
  s.exclude=!$('#page'+i).checked
  if(s.exclude)return
  for(const o of s.items)if(excludedLinks.has(o.link)&&changesItems)delete o.link
  if($('#gc').checked){s.colors=['Global',...[0,1,2].map(j=>$('#gc'+j).value)];delete s.bg}
  if($('#ggrain').checked)s.grain=+$('#grain').value
  if($('#gp').checked)s.progress=!$('#gpValue').selectedIndex
  const c=project.components?.[$('#gsValue').value]
  if($('#gs').checked&&c&&!s.items.some(o=>o.link===c.id))s.items.push(fresh(c.source))
  for(const o of walk(s.items)){
   if(o.locked)continue
   if(o.kind==='text'){
    const role=o.role??(o.size>=W*.1?0:o.size>=W*.062?1:2)
    if($('#font'+role).checked)o.font=$('#font'+role).parentNode.nextElementSibling.value
    if($('#gc').checked)o.color=role===1?3:2
   }
   if($('#gradius').checked&&['block','media'].includes(o.kind))o.radius=+$('#radius').value
  }
  if($('#gmargin').checked)for(const o of s.items)if(!o.locked){
   const m=+$('#margin').value
   let r=bounds(o)
   const k=Math.min(1,(W-2*m)/r.width,(H-2*m)/r.height)
   if(k<1){scaleTree(o,k);r=bounds(o)}
   o.x+=Math.max(m,Math.min(W-m-r.width,r.x))-r.x
   o.y+=Math.max(m,Math.min(H-m-r.height,r.y))-r.y
  }
 })
 finishPro();library()
}
function scaleTree(o,k){
 resizeItem(o,k,k)
 for(const a of o.children||[]){a.x*=k;a.y*=k;scaleTree(a,k)}
}
function layoutLab(){
 const l=project.layout||{}
 modal('Yerleşim',`<div class="row">${field('Kolonlar',`<select id="cols">${options(['Kapalı','6','12'],String(l.cols))}</select>`)}
 ${field('Kenar (px)',`<input id="margin" type="number" value="${l.margin??64}">`)}
 ${field('İç boşluk (px)',`<input id="padding" type="number" value="${l.padding??24}">`)}</div>
 ${tick('rulers','Cetveller',l.rulers)}${tick('guides','Kenar ve iç boşluk rehberleri',l.guides)}
 <div class="row">${btn('plus','Dikey rehber',"addGuide('x')",'outline')}${btn('plus','Yatay rehber',"addGuide('y')",'outline')}${btn('trash','Temizle',"addGuide('')")}</div>
 <hr><h3>Seçili öğeler</h3><p>Otomatik dizilimde metin uzadıkça aşağıdaki öğeler kayar.</p>
 <div class="row">${btn('align-horizontal-space-around','Yatay dağıt',"distribute('x')",'outline')}${btn('align-vertical-space-around','Dikey dağıt',"distribute('y')",'outline')}</div>
 ${tick('stack','Otomatik dikey dizilim',!!one()?.stack)}<small>Rehberler çıktıda görünmez.</small>${btn('check','Uygula','setLayout()','full primary')}`)
}
function setLayout(){
 const clamp=id=>Math.min(Math.min(W,H)*.4,Math.max(0,+$(id).value))
 project.layout={...project.layout,cols:+$('#cols').value||0,rulers:$('#rulers').checked,guides:$('#guides').checked,margin:clamp('#margin'),padding:clamp('#padding')}
 if(!$('#stack').checked)sel().forEach(o=>delete o.stack)
 else if(sel().length>1){
  const id=uid()
  sel().filter(o=>!o.locked).sort((a,b)=>a.y-b.y).forEach((o,i)=>o.stack={id,i})
 }
 finishPro()
}
function addGuide(axis){
 const lines=(project.layout??={}).lines??=[]
 if(axis)lines.push({axis,pos:.5})
 else lines.length=0
 setLayout()
}
function distribute(axis){
 const key=axis==='x'?'width':'height'
 const rows=sel().filter(o=>!o.locked).map(o=>({o,r:bounds(o)})).sort((a,b)=>a.r[axis]-b.r[axis])
 if(rows.length<3){dialog.querySelector('p').textContent='En az üç kilitsiz öğe seç.';return}
 const last=rows.at(-1).r
 let pos=rows[0].r[axis]
 const gap=(last[axis]+last[key]-pos-rows.reduce((n,a)=>n+a.r[key],0))/(rows.length-1)
 for(const {o,r} of rows){delete o.stack;o[axis]+=pos-r[axis];pos+=gap+r[key]}
 finishPro()
}
function reflow(s,p){
 const groups=new Map()
 for(const o of s.items)if(o.stack){
  if(!groups.has(o.stack.id))groups.set(o.stack.id,[])
  groups.get(o.stack.id).push(o)
 }
 for(const group of groups.values()){
  let y
  for(const o of group.sort((a,b)=>a.stack.i-b.stack.i)){
   const r=bounds(o,p)
   if(y!=null&&!o.locked)o.y+=y-r.y
   y=(y!=null&&!o.locked?y:r.y)+r.height+(p.layout?.padding||0)
  }
 }
}
function layoutOverlay(){
 const l=project.layout;if(!l)return
 const strokeWidth=1/scale
 function line(axis,pos,stroke,drag=false){
  const x=axis==='x'
  const n=new Konva.Line({points:x?[0,0,0,H]:[0,0,W,0],strokeWidth,stroke,listening:!!drag,draggable:!!drag,hitStrokeWidth:10/scale,[axis]:pos})
  layer.add(n)
  if(drag){
   n.on('dragmove',()=>{n[x?'y':'x'](0);n[axis](Math.max(0,Math.min(x?W:H,n[axis]())))})
   n.on('dragend',()=>{drag.pos=n[axis]()/(x?W:H);commit()})
  }
 }
 const m=l.margin||0
 if(l.cols)for(let i=0;i<=l.cols;i++)line('x',m+i*(W-2*m)/l.cols,'#7288ff90')
 for(const [axis,size] of [['x',W],['y',H]]){
  if(l.guides)for(const v of [m,m+l.padding])for(const at of [v,size-v])line(axis,at,'#de6794bb')
  if(l.rulers)for(let i=0;i<size;i+=Math.max(50,Math.ceil(45/scale/50)*50)){
   layer.add(new Konva.Text({text:String(i),fontSize:10/scale,fill:'#fff',stroke:'#0008',strokeWidth:2/scale,fillAfterStrokeEnabled:true,x:axis==='x'?i:3,y:axis==='y'?i:3,listening:false}))
  }
 }
 for(const r of l.lines||[])line(r.axis,r.pos*(r.axis==='x'?W:H),'#00b7c7',r)
}
function contrast(a,b){
 const lum=s=>[1,3,5].reduce((v,i,j)=>{
  const x=parseInt(s.slice(i,i+2),16)/255
  return v+[.2126,.7152,.0722][j]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
 },.05)
 const ratio=lum(a)/lum(b);return Math.max(ratio,1/ratio)
}
function colorLab(){
 const c=currentColors()
 const colors=new Set()
 for(const s of project.slides){
  const palette=s.colors||project.colors
  colors.add(s.bg||palette[1])
  for(const o of walk(s.items))for(const v of [palette[o.color]||o.color,o.fx?.accent,o.highlight?.[2],...(o.spans||[]).map(a=>a.color)])if(/^#[\da-f]{6}$/i.test(v))colors.add(v)
 }
 modal('Renk stüdyosu',`<div class="row">${['Zemin','Metin','Vurgu'].map((v,i)=>field(v,`<input type="color" id="lab${i}" value="${i?c[i+1]:slide().bg||c[1]}" oninput="labView()">`)).join('')}</div>
 <div id="labView"></div><div id="tones" class="row"></div>
 <div class="row">${btn('shuffle','Karıştır','shuffleColors()','outline')}${btn('pipette','Görselden al',"document.getElementById('sampleFile').click()",'outline')}<input hidden type="file" id="sampleFile" accept="image/*" onchange="extractColors(this.files[0])"></div>
 <p>Ton seçerek vurguyu değiştir.</p>${btn('check','Sayfaya uygula','applyLab()','primary full')}
 <hr><h3>Projede renk değiştir</h3><div class="row"><select id="oldColor" onchange="document.getElementById('oldSample').style.background=this.value">${options([...colors],'')}</select><span id="oldSample" style="background:${[...colors][0]}"></span>→<input type="color" id="newColor" value="${c[3]}">${btn('replace','Değiştir','replaceColor()','outline')}</div>`)
 labView()
}
const labValues=()=>[0,1,2].map(i=>$('#lab'+i).value)
function labView(){
 const [bg,fg,accent]=labValues()
 $('#labView').innerHTML=`<div style="background:${bg};color:${fg}">Aa <span style="color:${accent}">Aa</span></div><p>Metin ${contrast(bg,fg).toFixed(1)}:1 · Vurgu ${contrast(bg,accent).toFixed(1)}:1 · Hedef 4,5:1</p>`
 $('#tones').innerHTML=Array.from({length:9},(_,i)=>{
  const t=(i-4)/5
  const hex='#'+[1,3,5].map(j=>Math.round(parseInt(fg.slice(j,j+2),16)*(1-Math.abs(t))+255*Math.max(t,0)).toString(16).padStart(2,'0')).join('')
  return `<button style="background:${hex}" title="${hex}" onclick="$('#lab2').value='${hex}';labView()"></button>`
 }).join('')
}
function shuffleColors(){
 const list=palettes().flatMap(c=>c.slice(1))
 const pick=a=>a[Math.floor(Math.random()*a.length)]
 const bg=pick(list),fg=pick(list.filter(c=>contrast(c,bg)>=4.5))||(contrast(bg,'#ffffff')>4.5?'#ffffff':'#000000')
 setLab([bg,fg,pick(list.filter(c=>contrast(c,bg)>=3&&c!==fg))||fg])
}
function setLab(colors){colors.forEach((v,i)=>$('#lab'+i).value=v);labView()}
async function extractColors(file){
 if(!file)return
 const im=new Image(),view=$('#labView')
 im.src=URL.createObjectURL(file)
 try{
  await im.decode();if(view!==$('#labView'))return
  const c=document.createElement('canvas');c.width=c.height=64
  const ctx=c.getContext('2d');ctx.drawImage(im,0,0,64,64)
  const pixels=ctx.getImageData(0,0,64,64).data,bins=new Map()
  for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>127){
   const key='#'+Array.from(pixels.slice(i,i+3),v=>(v&240).toString(16).padStart(2,'0')).join('')
   bins.set(key,(bins.get(key)||0)+1)
  }
  const list=[...bins.keys()].sort((a,b)=>bins.get(b)-bins.get(a)),bg=list[0]
  if(!bg)throw Error()
  const fg=list.find(v=>contrast(bg,v)>4.5)||(contrast(bg,'#ffffff')>4.5?'#ffffff':'#000000')
  setLab([bg,fg,list.find(v=>v!==fg&&contrast(bg,v)>2)||list[1]||fg])
 }catch{view.textContent='Görsel okunamadı.'}finally{URL.revokeObjectURL(im.src)}
}
function applyLab(){
 const pal=['Özel '+uid().slice(0,5),...labValues()]
 ;(db.palettes??=[]).push(pal);slide().colors=pal;delete slide().bg
 finishPro();library()
}
function replaceColor(){
 const a=$('#oldColor').value,b=$('#newColor').value
 const rep=v=>v===a?b:v
 project.colors=project.colors.map(rep)
 for(const s of project.slides){
  if(s.colors)s.colors=s.colors.map(rep)
  if(s.bg)s.bg=rep(s.bg)
  for(const o of walk(s.items)){
   if(o.color)o.color=rep(o.color)
   if(o.fx)o.fx.accent=rep(o.fx.accent)
   if(o.highlight)o.highlight[2]=rep(o.highlight[2])
   for(const span of o.spans||[])span.color=rep(span.color)
  }
 }
 finishPro();library()
}
function variations(){
 const title=one()?.kind==='text'?one().text:items().filter(o=>o.kind==='text').map(o=>o.text).join(' ')||project.name
 modal('Kapak varyasyonları',`<form class="row" onsubmit="event.preventDefault();generateCovers()"><input required id="coverTitle" maxlength="300" value="${esc(title)}"><button class="primary">Oluştur</button></form><p>Seçtiğin tasarım, mevcut sayfanın arkasına eklenir.</p><div id="covers"></div>`)
 generateCovers()
}
function coverVariant(target,page,text,i){
 const W=target.width,H=target.height
  const colors=copy(i?palettes()[(i*5)%palettes().length]:(page.colors||target.colors))
  const o=txt(text,0,Math.min(W,H)*[.135,.18,.115][i%3],2,W*.84,W*.08)
  Object.assign(o,copy(presets()[i%presets().length].style),{align:['center','left','right'][i%3]})
  Object.assign(o.fx,{auto:true,limit:H*.68})
  const s={items:[o],colors,grain:i%4===2?.12:0}
  o.y=(H-bounds(o,{...target,colors}).height)*[.5,.62,.36][i%3]
  if(i%2&&text.includes(' '))o.highlight=[text.lastIndexOf(' ')+1,text.length,colors[3]]
 return s
}
function generateCovers(){
 const text=$('#coverTitle').value.trim()
 if(!text)return
 const grid=$('#covers');grid.innerHTML=''
 for(let i=0;i<12;i++){
  const s=coverVariant(project,slide(),text,i),colors=s.colors
  const b=document.createElement('button')
  b.innerHTML=`<img src="${thumb({...project,slides:[s]},0,300)}"><small>${esc(colors[0])}</small>`
  b.onclick=()=>{project.slides.splice(idx+1,0,s);dialog.close();jump(idx+1);commit()}
  grid.append(b)
 }
}
function instagram(i,dark=false){
 const n=project.slides.length
 modal('Instagram önizlemesi',`<div class="row spread">${btn(dark?'sun':'moon',dark?'Açık':'Koyu',`instagram(${i},${!dark})`)}${btn('maximize','Tam boy',`preview(${i})`)}</div>
 <article id="phone" class="${dark?'night':''}"><div class="row">${avatar(profile,29)}<b class="cut">${esc(profile.handles?.Instagram||profile.name)}</b></div>
 <img draggable="false" id="igPage" src="${thumb(project,i,780)}">
 <div class="row spread">${btn('chevron-left','',`instagram(${Math.max(i-1,0)},${dark})`,'','Önceki')}${i+1} / ${n}${btn('chevron-right','',`instagram(${Math.min(i+1,n-1)},${dark})`,'','Sonraki')}</div>
 <div class="row">${icon('heart')}${icon('message-circle')}${icon('send')}<span class="grow"></span>${icon('bookmark')}</div>
 <div class="igText">${esc(project.caption||'')}</div></article>`)
 const pic=$('#igPage')
 pic.onpointerdown=e=>{
  const x=e.clientX;pic.setPointerCapture(e.pointerId)
  pic.onpointerup=ev=>{const d=ev.clientX-x;if(Math.abs(d)>30)instagram(Math.max(0,Math.min(n-1,i-Math.sign(d))),dark)}
 }
 pic.onwheel=e=>{if(Math.abs(e.deltaX)>18){e.preventDefault();pic.onwheel=null;instagram(Math.max(0,Math.min(n-1,i+Math.sign(e.deltaX))),dark)}}
}
function checks(target=project){
 const project=target
 const W=project.width,H=project.height
 const out=[],fonts=new Set()
 project.slides.forEach((s,i)=>{
  const colors=s.colors||project.colors,p={...project,colors},bg=s.bg||colors[1]
  const warn=t=>out.push([i,t])
  if(!s.items.length)warn('Boş sayfa')
  for(const o of s.items){
   const r=bounds(o,p)
   if(r.x< -1||r.y< -1||r.x+r.width>W+1||r.y+r.height>H+1)warn('Tuval dışına taşma')
   else if(o.n!==10&&(r.x<W*.05||r.y<H*.05||r.x+r.width>W*.95||r.y+r.height>H*.95))warn('Güvenli alanın dışında (%5)')
  }
  for(const o of walk(s.items)){
   if(o.kind==='text'){
    fonts.add(o.font||p.font)
    if(!o.text.trim())warn('Boş metin')
    for(const a of o.spans||[])fonts.add(a.font)
    if([colors[o.color]||o.color||colors[2],o.highlight?.[2],...(o.spans||[]).map(a=>a.color)].some(v=>v&&contrast(v,bg)<3))warn('Zeminle düşük metin kontrastı')
   }
   const file=o.file||o.fx?.file
   if(file){
    const im=images.get(file)
    if(!im)warn('Eksik görsel')
    else if(im.width<o.w*(o.zoom||1)||im.height<o.h*(o.zoom||1))warn('Düşük görsel çözünürlüğü')
   }
  }
 })
 if(fonts.size>2)out.push([0,fonts.size+' farklı font kullanılıyor'])
 return out
}
function audit(){
 const results=checks()
 modal('Çıktı kontrolü',`<p>Sayfa zemini ve öğe sınırlarına göre ön kontrol. Katman örtüşmeleri ve efektler sonucu değiştirebilir.</p><div class="agenda">${results.map(([i,v])=>`<button onclick="dialog.close();jump(${i})">${i+1}. sayfa · ${v}${icon('arrow-up-right')}</button>`).join('')||'Uyarı yok.'}</div>${btn('download','Dışa aktar','exportMenu()','primary full')}`)
}
function scaleExtras(o,k){
 if(o.fx?.limit)o.fx.limit*=k
 if(o.fx?.blur)o.fx.blur*=k
 for(const s of o.spans||[])s.size*=k
}
