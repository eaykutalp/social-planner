function syncAlerts(){
 const rows=[]
 if(workspace.alerts)for(const p of workspace.profiles)for(const x of p.data.posts){
  const at=Date.parse(x.date+'T'+x.time)/1000
  if(x.status===2&&!x.shared?.length&&at>Date.now()/1000)rows.push([p.id+x.id,p.name,x.name,String(at)])
 }
 return call('notify',JSON.stringify(rows.sort((a,b)=>a[3]-b[3]).slice(0,60))).catch(()=>toast('Bildirimler güncellenemedi.'))
}
function appSettings(){
 modal('Uygulama ayarları',`<div class="settings">
 ${field('Açılış ekranı',`<select onchange="workspace.start=this.selectedIndex;save()">${options(pages,pages[workspace.start||0])}</select>`)}
 <label><input type="checkbox" ${workspace.snap!==false?'checked':''} onchange="workspace.snap=this.checked;save()"> Akıllı hizalama</label>
 <label><input type="checkbox" ${workspace.alerts?'checked':''} onchange="enableAlerts(this)"> macOS bildirimleri</label>
 <small id="alertInfo">Tüm profillerdeki en yakın 60 plan için paylaşım saatinde bildirim al.</small>
 ${btn('plug','MCP bağlantısı','mcpSettings()','outline full')}<hr><div class="row spread"><b class="cut">${esc(vault)}</b>${btn('folder','Kasa yönetimi','vaultMenu()','outline')}</div></div>`)
}
async function enableAlerts(input){
 input.disabled=true
 try{
  workspace.alerts=input.checked&&await call('permission')
  if(!workspace.alerts&&input.checked)$('#alertInfo').textContent='Sistem Ayarları → Bildirimler → Social Planner bölümünden izin ver.'
  await save()
 }catch{toast('Bildirim izni alınamadı.')}
 finally{input.checked=!!workspace.alerts;input.disabled=false}
}
function board(el,list){
 el.innerHTML=`<div class="row spread pageTitle"><div><small>${esc(profile.name)}</small><h1>Kanban</h1></div>
 <div class="row"><div class="segments">${btn('','Ay','week=false;kanban=false;go()')}${btn('','Hafta','week=true;kanban=false;go()')}${btn('columns-3','Kanban','','chosen')}</div>${btn('plus','Planla','details()','primary')}</div></div>
 <div class="board">${states.map((s,i)=>{
 const cards=list.filter(x=>statusOf(x)===i)
 return `<div ondragover="event.preventDefault();this.classList.add('over')" ondragleave="if(!this.contains(event.relatedTarget))this.classList.remove('over')" ondrop="this.classList.remove('over');boardDrop(event,${i})">
 <div class="row spread"><b class="tag s${i}">${s}</b><small>${cards.length}</small></div>
 ${cards.map(x=>`<article class="recordCard" data-post="${esc(x.id)}" draggable="true" ondragstart="event.dataTransfer.setData('post','${x.id}')" onclick="details('${x.id}')">
 ${postControls(x)}${x.slides?`<img draggable="false" src="${thumb(x,0,300)}">`:''}<small>${esc(x.type)} · ${fmt(x.date)} ${x.date?esc(x.time):''}</small><h3>${esc(x.name)}</h3>${checkboxes(x)}</article>`).join('')}</div>`
 }).join('')}</div>`
}
function boardDrop(e,i){
 e.preventDefault()
 const x=findPost(e.dataTransfer.getData('post'))
 if(!x||statusOf(x)===i)return
 if(i===3||x.shared.length||i===2&&!x.date){
  if(i===3)return details(x.id,today(),'share')
  details(x.id)
  dialog.querySelectorAll('.fullChecks input').forEach(n=>n.checked=false)
  syncStatus()
  if(x.shared.length)$('#sharedStatus').parentNode.after(Object.assign(document.createElement('small'),{textContent:'Kaydedersen paylaşım işaretleri kaldırılır.'}))
  $('#pstate').selectedIndex=i
  if(i===2&&!x.date)$('#pdate').focus()
  return
 }
 x.status=i;x.updated=Date.now();finish()
}
const tones=['Siyah','Beyaz','Gri','Kırmızı','Turuncu','Sarı','Yeşil','Mavi','Mor','Pembe','Kahverengi','Çok renkli']
function snapNode(e){
 const node=e.target
 // Transformer emits its own dragmove immediately after the content node.
 if(!node.id()||node===tr||node.getParent()!==layer)return
 layer.find('.guide').forEach(n=>n.destroy())
 if(workspace.snap===false||e.evt?.altKey)return
 const box=n=>n.getClientRect({relativeTo:layer})
 const moving=tr?.nodes().includes(node)?tr.nodes():[node]
 const boxes=moving.map(box)
 const r={}
 for(const [axis,key] of [['x','width'],['y','height']]){
  r[axis]=Math.min(...boxes.map(b=>b[axis]))
  r[key]=Math.max(...boxes.map(b=>b[axis]+b[key]))-r[axis]
 }
 const others=layer.getChildren().filter(n=>!moving.includes(n)&&n.id()&&n.visible()).map(box)
 for(const [axis,key,size] of [['x','width',W],['y','height',H]]){
  const anchors=b=>[b[axis],b[axis]+b[key]/2,b[axis]+b[key]]
  const l=project.layout
  const targets=[size/2,0,size,...others.flatMap(anchors),...(l?.lines||[]).filter(v=>v.axis===axis).map(v=>v.pos*size)]
  if(l?.guides)for(const m of [l.margin,l.margin+l.padding])targets.push(m,size-m)
  if(l?.cols&&axis==='x')for(let i=0;i<=l.cols;i++)targets.push(l.margin+i*(W-2*l.margin)/l.cols)
  let delta=7/scale,guide
  function test(d,g){if(Math.abs(d)<Math.abs(delta)){delta=d;guide=g}}
  for(const a of anchors(r))for(const t of targets)test(t-a,[t])
  const cross=axis==='x'?'y':'x',span=axis==='x'?'height':'width'
  const row=others.filter(b=>b[cross]<r[cross]+r[span]&&b[cross]+b[span]>r[cross]).sort((a,b)=>a[axis]-b[axis])
  for(let i=1;i<row.length;i++){
   const a=row[i-1][axis]+row[i-1][key],b=row[i][axis],gap=(b-a-r[key])/2
   if(gap>0)test(a+gap-r[axis],[a,a+gap,b-gap,b])
  }
  if(!guide)continue
  for(const target of moving)target[axis](target[axis]()+delta)
  for(const t of guide)layer.add(new Konva.Line({name:'guide',points:axis==='x'?[t,0,t,H]:[0,t,W,t],stroke:t===size/2?'#e23693':'#6940ff',strokeWidth:2/scale,shadowColor:'#fff',shadowBlur:2/scale,shadowOpacity:.95,listening:false}))
 }
}
function chartForm(o){
 modal('Grafik oluşturucu',`<form class="settings" onsubmit="event.preventDefault();saveChart(${!!o})">
 <div class="row">${field('Grafik',`<select id="chartType">${options(['Çizgi','Sütun'],o?.n===8?'Sütun':'Çizgi')}</select>`)}
 ${field('Başlık',`<input id="chartTitle" maxlength="32" value="${esc(o?.chartTitle??'Dönüşümler')}">`)}</div>
 ${field('Veriler',`<textarea rows="7" id="chartData" required>${esc((o?.series||'18,34,25,48,41,73,89').split(',').map((v,i)=>(o?o.labels?.[i]||String(i+1):['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'][i])+'; '+v.trim()).join('\n'))}</textarea>`)}
 <small id="chartHint">Her satıra bir etiket ve değer gir. Örnek “Ocak; 12,5”. Excel’den iki sütun da yapıştırabilirsin.</small>
 <button class="primary">${o?'Grafiği güncelle':'Tuvale ekle'}</button></form>`)
}
function saveChart(editing){
 const rows=$('#chartData').value.trim().split(/\r?\n/).map(s=>s.split(/[;\t]/).map(t=>t.trim()))
 if(rows.length<2||rows.length>40||rows.some(([label,v,extra])=>!label||!v||extra!==undefined||!/^\d+([.,]\d+)?$/.test(v)||!Number.isFinite(+v.replace(',','.')))){
  $('#chartHint').textContent='2–40 satır gir. Her satırda etiket ve sıfır veya pozitif sayı olmalı. Örnek “Mart; 42”.';return
 }
 const n=7+$('#chartType').selectedIndex,o=editing?one():block(n)
 if(!editing){
  const k=Math.min(W/1080,H/600)
  o.w*=k;o.h*=k;o.x=(W-o.w)/2;o.y=(H-o.h)/2
  items().push(o);selected=[o.id]
 }
 Object.assign(o,{n,chartTitle:$('#chartTitle').value.trim(),labels:rows.map(r=>r[0]),series:rows.map(r=>r[1].replace(',','.')).join(',')})
 dialog.close();refresh();commit()
}
function drawChart(o,fill,mut,rect,text,add){
 const values=o.series.split(',').map(Number),max=Math.max(.001,...values),step=820/values.length,points=[]
 const label=(v,x,y,size,w,align='center')=>text(v,x,y,size,fill,w,align).setAttrs({wrap:'none',ellipsis:true})
 label(o.chartTitle,10,0,36,820,'left')
 for(let i=0;i<5;i++)rect(10,95+i*58,820,2,mut,0,.24)
 values.forEach((v,i)=>{
  const x=10+step*(i+.5),h=v/max*232,y=327-h
  points.push(x,y)
  if(o.n===8)rect(x-step*.32,y,step*.64,h,fill,Math.min(h/2,7))
  if(i%Math.ceil(values.length/10)===0){
   const w=Math.min(step*Math.ceil(values.length/10),160),left=Math.max(0,Math.min(840-w,x-w/2))
   label(o.labels[i],left,343,22,w)
   label(v.toLocaleString('tr-TR'),left,y-34,22,w)
  }
 })
 if(o.n===7){
  add('Line',{points,stroke:fill,strokeWidth:6,lineJoin:'round'})
  for(let i=0;i<points.length;i+=2)add('Circle',{x:points[i],y:points[i+1],radius:7,fill})
 }
}
dialog.addEventListener('click',e=>{
 if(e.target!==dialog||!dialog.querySelector('.profile-list'))return
 const b=dialog.getBoundingClientRect()
 if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
})
