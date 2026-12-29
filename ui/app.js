
const $=s=>document.querySelector(s),main=$('main'),dialog=$('dialog'),uid=()=>crypto.randomUUID(),copy=structuredClone
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const icon=n=>`<i data-lucide="${n}"></i>`,paint=()=>lucide.createIcons()
const btn=(n,t,action,cls='',title=t)=>`<button class="${cls}" title="${esc(title)}" onclick="${action}">${n?icon(n):''}${t}</button>`
const field=(label,body)=>`<label>${label}${body}</label>`,options=(arr,v)=>arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('')
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),today=()=>dateKey(new Date()),day=d=>new Date(d+'T12:00')
const fmt=(d,opts={day:'numeric',month:'short'})=>d?day(d).toLocaleDateString('tr-TR',opts):'Tarihsiz'
let toastTimer
function toast(t){clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').style.display='block';toastTimer=setTimeout(()=>$('#toast').style.display='none',3500)}
const call=(...args)=>window.webkit.messageHandlers.planner.postMessage(args)
function modal(title,html){dialog.innerHTML=`<div class="row spread"><h2>${esc(title)}</h2>${btn('x','','dialog.close()')}</div>${html}`;paint();dialog.showModal()}
window.onunhandledrejection=e=>{console.error(e.reason);toast(String(e.reason))}
let db,vault='',page=0,project,idx=0,tab=0,focusDate=new Date(),week=false,writing=Promise.resolve(),failed=false,busy=false
const states=['Taslak','Hazır','Planlandı','Paylaşıldı'],pages=['Ana sayfa','Takvim','İçerik Stüdyosu','Fikir kutusu','Brand Assets']
const pageIcons=['house','calendar-days','layers','lightbulb','shapes']
const themes=[['Traverten','#f6f3ed','#201f1d','#79736a'],['Bordo','#400f20','#fff1dc','#d9a4a3'],['Gece','#141619','#f6f4ef','#999fa9'],['Orman','#123b34','#faf6df','#a0beac'],['Buz','#dee7f5','#122649','#52698c'],['Kum','#ead6be','#361e1a','#895339']]
function welcome(){
 main.innerHTML=`<div class="welcome"><article><div class="intro">${brand()}<h1>İçerik stüdyon.</h1><p>Her marka için ayrı bir profil oluştur. Tasarımların, fikirlerin ve takvimin seçtiğin klasörde saklanır.</p>${btn('folder-plus','Yeni kasa oluştur','choose(true)','primary')}${btn('folder-open','Mevcut kasayı aç','choose(false)','outline')}<br><br><small>Yalnızca bu Mac’te · Çevrimdışı çalışır</small><p id="error"></p></div><div class="cover">Fikirden<span>paylaşıma.</span></div></article></div>`;paint()
}
async function choose(create){
 if(busy)return
 busy=true
 try{
 if(db)await readyToSwitch()
 const result=await call(create===null?'restore':create?'create':'open');if(!Array.isArray(result)){if(!db)welcome();return}
 vault=result[0];dbFile=result[2]||'SocialPlanner.sqlite'
 workspace=readWorkspace(result[1]);failed=false
 await activateWorkspace()
 if(result[1]==='null')await save()
 }catch(e){if(!db)welcome();if($('#error'))$('#error').textContent=String(e);else modal('Kasa açılamadı',`<p>${esc(e)}</p>`)}
 finally{busy=false}
}
let saveNumber=0
function save(){
 const livePosts=new Set(db.posts.map(p=>p.id))
 for(const idea of db.ideas)if(idea.postId&&!livePosts.has(idea.postId))delete idea.postId
 const revision=++saveNumber
 if($('#status'))$('#status').textContent='Kaydediliyor…';let data=JSON.stringify(workspace)
 writing=writing.then(()=>call('save',data)).then(()=>{failed=false;return syncAlerts()}).catch(e=>{failed=true;toast(String(e))}).finally(()=>{
  if(revision!==saveNumber)return
  if(failed&&$('section')&&!$('#retry'))$('section').insertAdjacentHTML('afterbegin','<button class="danger" id="retry" onclick="save().then(()=>go())">Kayıt hatası · Tekrar dene</button>')
  if($('#status'))$('#status').textContent=failed?'Kayıt hatası · Tekrar dene':'Kaydedildi'})
 return writing
}
function vaultMenu(){modal(vault,`<p>Bu klasörde ${esc(dbFile)}, Medya, Fontlar ve Ciktilar saklanır. Taşımak için uygulamayı kapatıp klasörün tamamını kopyala.</p><hr>${btn('folder','Finder’da göster',`call('show')`,'full outline')}${btn('folder-open','Başka kasa aç','choose(false)','full')}${btn('folder-plus','Yeni kasa oluştur','choose(true)','full')}`)}
function go(p=page){
 document.querySelector('.cardActions')?.dismiss()
 main.className='dashboard'
 destroyStage();project=null;page=p
 main.innerHTML=`${sidebar(p)}<div class="page"><section></section></div>`
 const section=$('section')
 const posts=db.posts.slice().sort((a,b)=>b.updated-a.updated)
 const title=(t,b)=>`<div class="row spread pageTitle"><div><small>${esc(profile.name)}</small><h1>${t}</h1></div>${b}</div>`
 if(p===0)renderHome(section,posts)
 if(p===1)calendar(section)
 if(p===2)studioList(section,posts,title)
 if(p===3)renderIdeas(section,title)
 if(p===4)renderAssets(section)
 if([1,3,4].includes(p))installSelection(section)
 if(failed)section.insertAdjacentHTML('afterbegin','<button class="danger" id="retry" onclick="save().then(()=>go())">Kayıt hatası · Tekrar dene</button>')
 paint()
}
function idea(i=-1){
 const x=db.ideas[i]||{}
 modal('Fikir',field('Başlık',`<input id="iname" value="${esc(x.name)}">`)+field('Kategori',`<input id="itag" value="${esc(x.tag||'Google Ads')}">`)+field('Not ve referans bağlantısı',`<textarea id="inote">${esc(x.note)}</textarea>`)+field('Referans görseli',`<input type="file" accept="image/*" id="iphoto">`)+`<div class="row spread">${i>=0?btn('trash','Sil',`deleteRecords('ideas',[db.ideas[${i}]])`,'danger'):''}${btn('check','Kaydet',`storeIdea(${i})`,'primary')}</div>`)
}
async function storeIdea(i){
 const x={...db.ideas[i],name:$('#iname').value.trim(),tag:$('#itag').value,note:$('#inote').value,photo:db.ideas[i]?.photo}
 if(!x.name)return $('#iname').focus()
 if(busy)return
 if($('#iphoto').files[0]){
  busy=true
  try{x.photo=await importFile($('#iphoto').files[0])}
  finally{busy=false}
 }
 if(i<0)db.ideas.unshift(x);else db.ideas[i]=x;finish()
}
function finish(){dialog.close();save();if(!project)go()}
function fromIdea(i){const x=db.ideas[i];if(ideaPost(x))return openPost(x.postId);createPost(x.name,x.note,x);if(x.photo&&images.has(x.photo)){addSlide(12);if(!db.media.includes(x.photo))db.media.push(x.photo);insert(4,db.media.indexOf(x.photo));jump(0)}}
function shift(d,n){let v=new Date(d);v.setDate(v.getDate()+n);return v}
function monday(d){return shift(d,-((d.getDay()+6)%7))}
function changeDate(n){focusDate=n===0?new Date():week?shift(focusDate,n*7):new Date(focusDate.getFullYear(),focusDate.getMonth()+n,1);go()}
function removePost(id){modal('İçerik silinsin mi?',`<p>İçerik, tasarımı ve paylaşım bilgileri birlikte silinir. Bu işlem geri alınamaz.</p><div class="row">${btn('','Vazgeç','dialog.close()')}${btn('trash','Sil',`db.posts=db.posts.filter(x=>x.id!=='${id}');project=null;finish()`,'danger')}</div>`)}
const images=new Map()
let W=1080,H=1350
const templates=['Kapak','Logo + başlık','Karşılaştır','Büyük sayı','Kontrol listesi','Doğru / yanlış','Vaka analizi','Ekran görüntüsü','Grafik','Adımlar','Alıntı','Kapanış','Boş','Self Hosted','Ink Trap','Free Mockups','Sites','Editorial CTA','Üçlü Vitrin']
const elements=['ROAS','CTR','CPC','CPA','CPM','Gelir','Harcama','Çizgi grafik','Sütun grafik','Huni','Dikdörtgen','Daire','Çizgi','Ok','Onay','Çarpı','Arama','Tarayıcı','Instagram',...socialIcons.map(([name])=>name)]
const google=logos.findIndex(x=>x[0]==='Google Ads')
function load(id,src){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>{images.set(id,im);res(im)};im.onerror=()=>rej(Error('Görsel açılamadı'));im.src=src})}
function logoSrc(i,color){return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(logos[i][3]||`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="960" viewBox="0 0 24 24"><path fill="${color||'#'+logos[i][1]}" d="${logos[i][2]}"/></svg>`)}
async function importFile(f){
 const src=URL.createObjectURL(f),id=uid()+'.png'
 try{
 const im=await load(id,src),r=Math.min(1,2560/Math.max(im.width,im.height)),c=document.createElement('canvas')
 c.width=Math.max(1,im.width*r);c.height=Math.max(1,im.height*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height)
 const png=c.toDataURL();await call('put',id,png.split(',')[1],profile.folder);await load(id,png);db.media.push(id);(db.mediaNames??={})[id]=f.name;return id
 }finally{URL.revokeObjectURL(src)}
}
const item=(kind,x,y,w,h,props={})=>({id:uid(),kind,x,y,w,h,angle:0,opacity:1,...props})
const txt=(text,y,size,color=2,w=960,x=(1080-w)/2)=>item('text',x,y,w,size,{text,size,color,align:'center',spacing:-.055,line:1.04})
const logo=(n,y=555,w=240)=>item('logo',(1080-w)/2,y,w,w,{n})
const block=(n,y=470)=>n>=socialStart?item('block',480,615,120,120,{n,color:2,strokeWidth:1.8}):item('block',120,y,840,374,{n,text:['8,42×','3,7%','₺4,50','₺124','₺58','₺85.000','₺12.000'][n]||'Google Ads',sub:n<7?'↗ %24,6':'socialplanner.studio',series:'18, 34, 25, 48, 41, 73, 89',color:2})
function editorialCTA(){
 const label=(text,x,y,size,color=2)=>({...txt(text,y,size,color,980-x,x),align:'left',font:'Helvetica Neue',spacing:-.048})
 const rule=y=>({...block(10,y),x:100,w:880,h:2,radius:0,opacity:.38})
 const layers=[label('Bu gönderiyi',90,222,148),label('kaybetme.',90,362,148,3),rule(602)]
 const rows=[[1,'Beğen'],[0,'Sonrası için kaydet'],[3,'Bir arkadaşına gönder'],[5,'Takip et']]
 rows.forEach(([iconIndex,text],i)=>{
  const y=672+i*136
  layers.push({...block(socialStart+iconIndex),x:100,y,w:66,h:66,strokeWidth:1.65},label(text,209,y+2,60))
 })
 return {items:layers,progress:false}
}
const galleryPalette=['Porselen','#f8f8f6','#101014','#87878e']
function galleryTemplate(){
 const line=(str,y,size,color,bold=false,limit=110)=>({
  ...txt(str,y,size,color,952,64),font:'Helvetica Neue',align:'left',bold,line:1.02,fx:{auto:true,limit}
 })
 return {colors:copy(galleryPalette),items:[
  line('Reklamına tıklayanlar\nneden alışveriş',105,108,3,false,230),
  line('yapmadan çıkıyor?',328,108,2,true,120),
  {...line('Ürün sayfanda bu 3 noktayı kontrol et.',506,48,2,false,100),opacity:.66},
  ...[0,1,2].map(i=>item('media',64+i*322,630,308,572,{gallery:true,mask:'Dikdörtgen',radius:7}))
 ]}
}
function template(n,name){
 if(n===18)return galleryTemplate()
 if(n===17)return editorialCTA()
 if(n>=13)return poster(n)
 let o=[]
 switch(n){
 case 0:o=name?[txt(name,475,134)]:[txt('Logonu sil.',443,155),txt('Hâlâ senin\nmarkan mı?',598,155,3)];break
 case 1:o=[logo(google,315,170),txt('Google Ads’te',565,127),txt('5 kritik hata.',700,127,3)];break
 case 2:o=[txt('Google Ads',400,142),txt('vs',580,87,3),txt('Meta Ads',709,142),txt('Hangisi sana uygun?',950,59,3)];break
 case 3:o=[txt('%340',440,310),txt('daha fazla dönüşüm.',805,89,3)];break
 case 4:o=[txt('Yayından önce',285,129),...['Dönüşüm takibi','Hedef kitle','Günlük bütçe'].map((t,i)=>txt('✓   '+t,537+i*150,75,3))];break
 case 5:o=[txt('×  Herkesi hedefle',460,100,3),txt('✓  Nişini seç',705,113)];break
 case 6:o=[txt('30 günlük sonuç',289,109),block(0,510),txt('Arama ağı kampanyası',982,54,3)];break
 case 7:o=[txt('Paneli incele.',245,129),block(17,500)];break
 case 8:o=[txt('Dönüşümler',270,135),block(7,534),txt('Son 7 gün',980,55,3)];break
 case 9:o=[txt('01',240,285,3),txt('Hedefini belirle.',615,120),txt('Trafik mi, satış mı?',822,73,3)];break
 case 10:o=[txt('“Tıklama bir araç,\nsatış bir sonuç.”',520,115)];break
 case 11:o=[txt('Kaydet.',448,210),txt('Bir sonraki kampanyanda\nyeniden bak.',726,75,3)]
 }
 return {items:o}
}
function setup(x){Object.assign(x,{width:1080,height:1350,slides:[template(0,x.name)],colors:copy(db.kit.colors),font:db.kit.font,progress:true})}
function createPost(name='',note='',source){let x=base(name||'Yeni içerik');setup(x);if(source)source.postId=x.id;x.caption=note;if(!name)x.slides[0]=template(1);db.posts.unshift(x);save();edit(x)}
function build(o,p){
 const g=new Konva.Group({x:o.x,y:o.y,rotation:o.angle,opacity:o.opacity,id:o.id,draggable:!o.locked,visible:!o.hidden})
 const ink=p.colors[2],bg=p.colors[1],mut=p.colors[3],fill=p.colors[o.color]||o.color||ink
 function add(Type,attrs){const a=new Konva[Type](attrs);g.add(a);return a}
 const rect=(x,y,width,height,color,r=0,opacity=1)=>add('Rect',{x,y,width,height,fill:color,cornerRadius:r,opacity})
 const text=(text,x,y,fontSize,color,width=780,align='left')=>add('Text',{text,x,y,fontSize,fill:color,width,align,fontFamily:p.font,letterSpacing:-fontSize*.045})
 if(o.kind==='text'){
 if(o.fx)advancedText(g,o,p,fill)
 else{
 const a=add('Text',{text:o.text||' ',width:o.w,fontSize:o.size,fontFamily:o.font||p.font,fontStyle:o.bold?'bold':'normal',letterSpacing:o.size*o.spacing,lineHeight:o.line,align:o.align,fill})
 o.h=a.height()
 if(o.highlight){
 const [start,end,color]=o.highlight
 a.letterSpacing(o.size*o.spacing||.00001)
 const drawText=a._sceneFunc
 a._sceneFunc=function(ctx){
 let offset=0
 this._fillFunc=function(c){
 const i=o.text.indexOf(this._partialText,offset)
 offset=Math.max(0,i)+this._partialText.length
 c.setAttr('fillStyle',i>=start&&i<end?color:fill)
 c.fillText(this._partialText,this._partialTextX,this._partialTextY)
 }
 drawText.call(this,ctx)
 }
 }
 }
 }else if(o.kind==='logo'||o.kind==='media'){
 const im=images.get(o.kind==='logo'?'logo'+o.n:o.file)
 if(o.gallery&&!o.file){
  const {w,h}=o
  rect(0,0,w,h,ink,o.radius,.085)
  rect(w*.43,h/2-w*.004,w*.14,w*.008,ink,1,.45)
  rect(w*.496,h/2-w*.07,w*.008,w*.14,ink,1,.45)
 }
 else if(im&&o.mask)maskImage(g,im,o)
 else if(im)add('Image',{image:im,width:o.w,height:o.h,cornerRadius:o.radius||0})
 else{rect(0,0,o.w,o.h,mut);text('Eksik medya',15,15,27,bg)}
 }else if(o.kind==='group'){
 for(const child of o.children)g.add(build(child,p))
 }else{
 const n=o.n;g.scale({x:o.w/840,y:o.h/374})
 rect(0,0,840,374,'#00000000')
 if(n>=socialStart){
  add('Path',{data:socialIcons[n-socialStart][1],scaleX:840/24,scaleY:374/24,stroke:fill,strokeWidth:o.strokeWidth??1.8,lineCap:'round',lineJoin:'round'})
 }else if(n<7){
 rect(0,0,840,374,fill,38);text(elements[n],46,46,47,bg);text(o.text,40,150,117,bg,745);text(o.sub,414,48,39,bg,375,'right')
 }else if(n===7||n===8){
 if(o.labels){drawChart(o,fill,mut,rect,text,add);return g}
 let data=o.series.split(',').map(Number).filter(Number.isFinite).slice(0,40);if(data.length<2)data=[0,1]
 const max=Math.max(1,...data.map(Math.abs))
 for(let i=0;i<5;i++)rect(0,20+i*83,840,2,mut,0,.28)
 const points=[]
 data.forEach((v,i)=>{let x=20+800*i/(data.length-1),y=352-Math.abs(v)/max*330;points.push(x,y);if(n===8)rect(840*i/data.length+7,y,840/data.length-14,354-y,fill,6)})
 if(n===7){add('Line',{points,stroke:fill,strokeWidth:9,lineJoin:'round'});for(let i=0;i<points.length;i+=2)add('Circle',{x:points[i],y:points[i+1],radius:12,fill})}
 }else if(n===9){for(let i=0;i<3;i++)add('Line',{points:[i*100,130*i,840-i*100,130*i,760-i*100,130*i+110,i*100+80,130*i+110],closed:true,fill,opacity:1-i*.23})}
 else if(n===10)rect(0,0,840,374,fill,o.radius??24)
 else if(n===11)add('Ellipse',{x:420,y:187,radiusX:420,radiusY:187,fill})
 else if(n===12||n===13)add(n===12?'Line':'Arrow',{points:[10,187,820,187],stroke:fill,fill,strokeWidth:12,pointerLength:40,pointerWidth:40})
 else if(n<16)text(n===14?'✓':'×',0,0,350,fill,840,'center')
 else{
 rect(0,0,840,374,fill,32,.09)
 text(n===16?'Google   ·   '+o.text:n===17?'●  ●  ●      '+o.sub:'◎   '+o.sub,36,36,40,fill)
 rect(0,109,840,2,fill,0,.18);text(n===16?o.sub:o.text,36,177,62,fill)
 }
 }
 if(o.shadow)g.getChildren().forEach(n=>n.setAttrs({shadowColor:'black',shadowBlur:28,shadowOffsetY:12,shadowOpacity:.17}))
 return g
}
function draw(layer,p,i,hideProgress=false){
 const W=p.width||1080,H=p.height||1350
 p={...p,colors:p.slides[i].colors||p.colors}
 const slide=p.slides[i]
 layer.add(new Konva.Rect({width:W,height:H,fill:slide.bg||p.colors[1],listening:false}))
 if(slide.grain>.4)layer.add(new Konva.Rect({width:W,height:H,fillPatternImage:texture(),opacity:slide.grain,listening:false}))
 for(const o of slide.items)layer.add(build(o,p))
 if(slide.grain&&slide.grain<=.4)layer.add(new Konva.Rect({width:W,height:H,fillPatternImage:texture(),opacity:slide.grain,listening:false}))
 if(slide.frame)layer.add(new Konva.Shape({listening:false,sceneFunc(ctx){
  const c=ctx._context;c.beginPath();c.rect(0,0,W,H);const r=Math.min(W,H)/1080;c.roundRect(16*r,16*r,W-32*r,H-32*r,48*r);c.fillStyle='#090a0d';c.fill('evenodd')
 }}))
 if(!hideProgress&&(slide.progress??p.progress)&&!slide.frame){
  const ratio=Math.min(W,H)/1080,count=p.slides.length,w=300/count
  for(let j=0;j<count;j++)layer.add(new Konva.Rect({x:W-(75+w*(count-j-1)+Math.min(w*.87,55))*ratio,y:H-90*ratio,width:Math.min(w*.87,55)*ratio,height:5*ratio,fill:p.colors[2],opacity:i===j?1:.2,listening:false}))
 }
}
function thumb(p,i=0,width=260,full=false,hideProgress=false){
 const W=p.width||1080,H=p.height||1350
 if(!full)width=Math.min(width,1500*W/H)
 const layer=new Konva.Group()
 draw(layer,p,i,hideProgress)
 const result=layer.toDataURL({x:0,y:0,width:W,height:H,pixelRatio:width/W})
 layer.destroy();return result
}
let stage,layer,tr,scale=1,selected=[],historyList=[],pos=0,clip=[],lastChange='',stamp=0
const slide=()=>project.slides[idx],items=()=>slide().items,sel=()=>items().filter(o=>selected.includes(o.id)),one=()=>sel()[0]
function destroyStage(){stage?.destroy();stage=null;selected=[]}
function resetHistory(){historyList=[JSON.stringify([project,idx])];pos=0;lastChange=''}
// Undo or paste can bring back a layer after its media entry was removed.
function restoreMediaRefs(objects){
 for(const o of walk(objects))for(const file of [o.file,o.fx?.file]){
  if(file?.endsWith('.png')&&images.has(file)&&!db.media.includes(file))db.media.push(file)
 }
}
function commit(key=''){
 restoreMediaRefs(items())
 syncComponents();for(const s of project.slides)reflow(s,project)
 project.updated=Date.now()
 if(!key||key!==lastChange||Date.now()-stamp>600)pos++
 stamp=Date.now();lastChange=key;historyList[pos]=JSON.stringify([project,idx]);historyList.length=pos+1
 if(pos>65){historyList.shift();pos--}
 save();if(!key||key==='move')strip();else{const im=$('.strip .active img');if(im)im.src=thumb(project,idx,144)}
}
function undo(n){if(!historyList[pos+n])return;let [p,i]=JSON.parse(historyList[pos+=n]);for(const k in project)if(!(k in p))delete project[k];Object.assign(project,p);idx=i;selected=[];lastChange='';for(const s of p.slides)restoreMediaRefs(s.items);$('.name').value=p.name;save();refresh();library()}
function edit(x){
 layersOpen=false
 main.className="studio";templateChoice=-2;onlyStars=false
 destroyStage();project=x;W=x.width??=1080;H=x.height??=1350;idx=0;tab=0;clip=[];resetHistory()
 main.innerHTML=`<header>${btn('arrow-left','','go()','','Geri')}<input aria-label="Tasarım adı" class="name" value="${esc(x.name)}" onchange="project.name=this.value||'Yeni içerik';commit()"><button id="status" class="muted" onclick="save()">Kaydedildi</button><span class="editorProfile cut">${avatar(profile,22)}<span class="cut">${esc(profile.name)}</span></span><div class="grow"></div>${btn('undo-2','','undo(-1)','','Geri al')}${btn('redo-2','','undo(1)','','Yinele')}${btn('scaling','Magic Resize','openResize()','outline')}${btn('calendar-days','Planla',`details('${x.id}')`,'outline')}${btn('eye','','instagram(idx)','outline','Önizle')}${btn('download','Dışa aktar','exportMenu()','primary')}</header><div class="editor"><div class="rail"></div><aside id="lib"></aside><div class="workspace"><div class="tools"></div><div class="desk"><div class="art"></div></div><div class="strip"></div></div><aside id="inspect"></aside></div>`
 stage=new Konva.Stage({container:$('.art'),width:W,height:H});layer=new Konva.Layer();stage.add(layer)
 stage.on('mousedown',e=>{
 if(e.target.getParent()===tr||e.target===tr)return
 const o=items().find(o=>layer.findOne('#'+o.id)?.isAncestorOf(e.target))
 if(!o)selected=[]
 else if(e.evt.shiftKey)selected=selected.includes(o.id)?selected.filter(id=>id!==o.id):[...selected,o.id]
 else if(!selected.includes(o.id))selected=[o.id]
 attach();inspect()
 })
 stage.on('click',e=>{
  const o=one()
  if(o?.gallery&&!o.file&&!o.locked&&e.evt.button===0&&layer.findOne('#'+o.id)?.isAncestorOf(e.target))chooseFrame(o)
 })
 stage.on('dblclick',()=>{if(one()?.kind==='text'){if($('#content')){$('#content').focus();$('#content').select()}}})
 stage.on('dragmove',snapNode)
 stage.on('dragend transformend',e=>{
 if(e.type==='dragend'&&e.target===tr)return
 layer.find('.guide').forEach(n=>n.destroy())
 if(!selected.length)return
 for(const o of sel()){
 let n=layer.findOne('#'+o.id);if(!n||o.locked)continue
 o.x=n.x();o.y=n.y();o.angle=n.rotation()
 let sx=n.scaleX(),sy=n.scaleY()
 if(o.kind==='block'){o.w=sx*840;o.h=sy*374}
 else if(o.kind==='group'){for(const c of o.children){resizeItem(c,sx,sy);c.x*=sx;c.y*=sy}}
 else resizeItem(o,sx,sy)
 }
 commit('move');refresh()
 })
 const desk=$('.desk')
 desk.ondragover=e=>e.preventDefault()
 desk.ondrop=e=>{
  e.preventDefault()
  const r=$('.art').getBoundingClientRect(),x=Math.max(0,Math.min(W,(e.clientX-r.left)/scale)),y=Math.max(0,Math.min(H,(e.clientY-r.top)/scale))
  const brandData=e.dataTransfer.getData('brand')
  if(brandData)return insertBrand(brandData,x,y)
  if(e.dataTransfer.files.length)return importMany([...e.dataTransfer.files],x,y)
  const data=e.dataTransfer.getData('asset')
  if(/^\[\d+,\d+\]$/.test(data))insert(...JSON.parse(data),x,y)
 }
 library();refresh();fit();layer.draw()
}
function resizeItem(o,x,y){scaleExtras(o,y);o.w*=x;o.h*=y;if(o.kind==='text')o.size*=y}
function fit(){if(!stage)return;const d=$('.desk');scale=Math.min((d.clientWidth-44)/W,(d.clientHeight-28)/H);stage.size({width:W*scale,height:H*scale});stage.scale({x:scale,y:scale})}
window.onresize=fit
function attach(){tr.nodes(sel().filter(o=>!o.locked&&!o.hidden).map(o=>layer.findOne('#'+o.id)).filter(Boolean))}
function redraw(){
 reflow(slide(),project);layer.destroyChildren();draw(layer,project,idx)
 tr=new Konva.Transformer({flipEnabled:false,borderStroke:'#7158dd',anchorStroke:'#7158dd',anchorSize:8,anchorCornerRadius:3,rotateAnchorOffset:22,ignoreStroke:true,boundBoxFunc:(prev,b)=>Math.abs(b.width)<8||Math.abs(b.height)<8?prev:b})
 layoutOverlay();layer.add(tr);attach();layer.draw()
}
function refresh(){
 const changed=W!==project.width||H!==project.height
 W=project.width||1080;H=project.height||1350
 if(changed)fit()
 redraw();inspect();strip()
}
function strip(){
 const bar=$('.strip');let prev=bar.scrollLeft;bar.style.setProperty('--slide-width',Math.min(145,Math.max(45,87*W/H))+'px')
 bar.innerHTML=project.slides.map((s,i)=>`<button class="${idx===i?'active':''}" draggable="true" ondragstart="event.dataTransfer.setData('slide','${i}')" ondragover="event.preventDefault()" ondrop="reorder(event,${i})" onclick="jump(${i})"><img draggable="false" src="${thumb(project,i,144)}"><small>${i+1}</small></button>`).join('')+btn('plus','','addSlide(12)','add','Boş sayfa')
 bar.scrollLeft=prev;bar.querySelector('.active').scrollIntoView({block:'nearest',inline:'nearest'})
 $('.tools').innerHTML=`<small>${idx+1} / ${project.slides.length}　·　${W} × ${H}　</small>`+btn('copy','','addSlide(-1)','','Sayfayı çoğalt')+btn('trash-2','','deleteSlide()','','Sayfayı sil')
 paint()
}
function jump(i){idx=i;selected=[];refresh();if(tab===0||tab===3)library()}
function reorder(e,i){const s=e.dataTransfer.getData('slide');if(!/^[0-9]+$/.test(s)||!project.slides[+s])return;project.slides.splice(i,0,...project.slides.splice(+s,1));jump(i);commit()}
function sizedTemplate(n){
 const s=template(n)
 return W===1080&&H===1350?s:resizeSlide(s,1080,1350,W,H)
}
function addSlide(n,colors=currentColors()){
 const next=n<0?copy(slide()):{...sizedTemplate(n),colors:copy(colors)}
 if(n<0)next.items=next.items.map(fresh)
 if(n>=0&&!items().length){project.slides[idx]=next;jump(idx)}
 else {project.slides.splice(idx+1,0,next);jump(idx+1)}
 commit()
}
function deleteSlide(){if(project.slides.length===1)return toast('En az bir sayfa kalmalı.');project.slides.splice(idx,1);jump(Math.min(idx,project.slides.length-1));commit()}
function preview(i){
 modal('Önizleme',`<img style="width:100%;max-height:68vh;object-fit:contain" src="${thumb(project,i,840)}"><div class="row spread">${btn('chevron-left','',`preview(${Math.max(0,i-1)})`)}${i+1} / ${project.slides.length}${btn('chevron-right','',`preview(${Math.min(project.slides.length-1,i+1)})`)}</div>`)
}
function exportPages(p,animated){
 const png=(i,hideProgress)=>thumb(p,i,p.width,true,hideProgress).split(',')[1]
 const pages=p.slides.map((_,i)=>png(i,animated&&i===0))
 // Keep the exported second slide intact while using a clean panel in the video.
 if(animated)pages.push(png(1,true))
 return pages
}
async function output(video=false){
 await writing;if(failed)return toast("Önce kaydı tekrar dene.")
 if(busy)return
 busy=true;dialog.close()
 try{
 toast(video?'Hareketli kapak hazırlanıyor…':'PNG dosyaları hazırlanıyor…')
 const animated=video&&project.slides.length>=2
 const pages=exportPages(project,animated)
 await call('export',slug(),animated?'video':'png',offsets.join(','),profile.folder,...pages)
 toast('Dosyalar Ciktilar klasöründe.')
 }catch(e){modal('Dışa aktarılamadı','<p>'+esc(e)+'</p>')}
 finally{busy=false}
}


function library(t=tab){
 tab=t
 const tabs=['Şablon','Metin','Logo','İkonlar','Medya','Stil','Markam','Bileşenler']
 $('.rail').innerHTML='<div class="shortcuts">'+pages.slice(0,4).map((name,i)=>btn(pageIcons[i],name,`go(${i})`,i===2?'here':'',name)).join('')+'</div>'+[0,6,1,2,3,7,4,5].map(i=>btn(['layout-template','type','shapes','heart','image','palette','folder-heart','blocks'][i],tabs[i],`library(${i})`,i===t?'active':'',i===6?'Brand Assets':tabs[i])).join('')
 const lib=$('#lib')
 if(t===6){lib.innerHTML='';renderAssetLibrary(lib);paint();return}
 lib.innerHTML=`<h3>${['Şablonlar','Metin ekle','Marka logoları','İkonlar','Medya','Marka kiti','','Bileşenler'][tab]}</h3>`
 if(!t)return templateLibrary(lib)
 if([2,3,7].includes(t))return visualLibrary(lib,t)
 if(t===1)lib.innerHTML+=btn('type','Tipografi stüdyosu','startType()','outline full')
 if(t===4)lib.innerHTML+=btn('upload','Görsel yükle',`$('#upload').click()`,'outline full')+`<p>Görseli tuvale sürükle veya ⌘V ile yapıştır.</p>`
 if(t===4)return mediaGrid(lib)
 if(t===5){
 const k=db.kit
 lib.innerHTML+=`<p>Yeni tasarımlar için varsayılan stil.</p>`+field('Yazı karakteri',fontSelect(k.font,"db.kit.font=this.value;save()"))+[1,2,3].map((j,i)=>field(['Zemin','Başlık','Vurgu'][i],`<input type="color" value="${k.colors[j]}" onchange="db.kit.colors[${j}]=this.value;save()">`)).join('')+btn('check','Tümüne uygula','project.font=db.kit.font;applyAll(db.kit.colors)','primary full')+btn('bookmark','Mevcut stili sakla','db.kit.colors=copy(currentColors());db.kit.font=project.font;save();library()','full')+`<hr><small>Logonu Medya’dan yükleyip sayfaya sürükleyebilirsin.</small>`
 }else{
 lib.innerHTML+='<div class="tiles">'+['Başlık','Alt başlık','Paragraf'].map((name,i)=>`<div class="tile" draggable="true" ondragstart="event.dataTransfer.setData('asset','[1,${i}]')" onclick="insert(1,${i})"><div class="sample" style="background:#f3f6f4;color:#173b33">${['Aa','Ab','¶'][i]}</div>${name}</div>`).join('')+'</div>'
 }
 paint()
}
function insert(t,i,x=W/2,y=H/2){
 if(t===8)return placeVector(i,x,y)
 if(t===7)return placeFrame(x,y)
 if(t===0)return addSlide(i,choice(i))
 let o
 if(t===1)o=txt(['Başlık','Alt başlık','Metnini yaz.'][i],0,[136,84,54][i])
 if(t===1)o.role=i
 if(t===2)o=logo(i)
 if(t===3){o=block(i);if([11,14,15].includes(i))o.w=o.h=240}
 if(t===4){const file=db.media[i],im=images.get(file);if(!im)return toast('Medya bulunamadı');const target=arguments.length>2?frameAt(x,y):one()
 if(target?.gallery&&!target.locked){
  Object.assign(target,{file,zoom:1,panX:.5,panY:.5})
  selected=[];commit();refresh();return
 }
 const w=Math.min(.8*W,.78*H*im.width/im.height);o=item('media',0,0,w,w*im.height/im.width,{file})}
 if(t!==4){const factor=Math.min(W/1080,H/1350);resizeItem(o,factor,factor)}
 o.x=x-o.w/2;o.y=y-o.h/2
 items().push(o);selected=[o.id];commit();refresh()
}
async function importMany(files,...point){
 if(busy)return
 busy=true
 try{for(const f of [...files])if(f.type.startsWith('image/')){await importFile(f);insert(4,db.media.length-1,...point);point=[]}library(4)}
 catch(e){toast(String(e))}
 finally{busy=false}
}
$('#upload').onchange=e=>{importMany([...e.target.files]);e.target.value=''}
function fontSelect(font,act){return `<select onchange="${act}">${options(['Helvetica Neue','Arial','Avenir Next','Georgia','Gill Sans','Futura','Didot','Menlo','Verdana','Palatino','Archivo Black','Unbounded',...(db.fonts||[]).map(f=>f.family)],font)}</select>`}
function update(k,v,rerender=false){
 const o=one();if(!o||o.locked)return
 if(k==='text'){delete o.highlight;delete o.spans}
 if(k==='bold'&&o.fx)o.fx.weight=v?700:400
 o[k]=v;commit(o.id+k);redraw();if(rerender)inspect()
}
function number(t,k,v,min=-4000,max=4000,step=1){return field(t,`<input type="number" step="${step}" min="${min}" max="${max}" value="${+v.toFixed(3)}" onchange="update('${k}',Math.min(${max},Math.max(${min},+this.value)),true)">`)}
function inspect(){
 const panel=$('#inspect'),o=one(),p={...project,colors:currentColors()},scroll=panel.scrollTop
 let html=btn('sliders-horizontal','Tasarım araçları','proMenu()','outline full proLaunch')+`<div class="row spread"><b>Sayfa paleti</b>${btn('plus','','newPalette()','outline','Özel palet oluştur')}</div><div class="swatches">${palettes().map((c,i)=>`<button class="${samePalette(p.colors,c)?'active':''}" style="background:${c[1]};color:${c[2]}" title="${esc(c[0])}" onclick="palette(${i})">A<span style="color:${c[3]};margin-left:-7px">a</span></button>`).join('')}</div><div class="row spread"><small class="cut">${esc(p.colors[0])}</small>${btn('','Tümüne uygula','applyAll(currentColors())')}</div><hr>`
 if(!o){
 html+=`<h3>Sayfa</h3><label>Gren<input type="range" min="0" max="0.9" step=".01" value="${slide().grain||0}" oninput="slide().grain=+this.value;redraw()" onchange="commit()"></label><label><input type="checkbox" ${slide().frame?'checked':''} onchange="slide().frame=this.checked;commit();refresh()"> Afiş çerçevesi</label><div class="row spread">Arka plan<input type="color" style="width:45px" value="${slide().bg||p.colors[1]}" onchange="slide().bg=this.value;commit();refresh()"></div><label><input type="checkbox" ${(slide().progress??p.progress)?'checked':''} onchange="project.progress=this.checked;project.slides.forEach(s=>delete s.progress);commit();refresh()"> İlerleme çizgisi</label>`+field('Seri yazı karakteri',fontSelect(p.font,'project.font=this.value;commit();refresh();library()'))
 }else{
 html+=`<div class="row spread"><b>${selected.length>1?selected.length+' öğe':'Seçim'}</b>${btn(o.locked?'lock':'lock-open','',`one().locked=!one().locked;commit();refresh()`,'','Kilitle / aç')}${btn('copy','','duplicate()','','Çoğalt')}${btn('trash-2','','removeSelection()','','Sil')}</div>`
 if(selected.length>1)html+=btn('group','Grupla','groupItems()','outline full')
 else if(!o.locked){
 if(o.gallery)html+=btn('image',o.file?'Görseli değiştir':'Görsel seç','chooseFrame(one())','outline full')
 if(o.gallery&&o.file)html+=btn('image-minus','Görseli kaldır','clearFrame()','full')
 if(o.kind==='media'&&o.file)html+=btn('crop','Kırp ve maskele','cropEditor()','outline full')
 if(o.link)html+=btn('component',project.components?.find(c=>c.id===o.link)?.master===o.id?'Ana bileşen':'Bağlı bileşen','components()','outline full')
 if(o.kind==='group')html+=btn('ungroup','Grubu çöz','ungroup()','outline full')
 if(o.kind==='text'){
 html+=btn('type','Tipografi stüdyosu','typography()','outline full')+field('Rol',`<select onchange="update('role',this.selectedIndex)">${options(['Başlık','Alt başlık','Gövde'],['Başlık','Alt başlık','Gövde'][o.role??(o.size>=W*.1?0:o.size>=W*.062?1:2)])}</select>`)+field('Metin',`<textarea id="content" oninput="update('text',this.value)">${esc(o.text)}</textarea>`)+`<div class="row"><small>Seçili metin</small><input title="Metinden bir bölüm seçip rengini değiştir" type="color" style="width:42px" value="${o.highlight?.[2]||p.colors[3]}" onchange="highlight(this.value)">${btn('eraser','',"update('highlight',null,true)",'','Vurguyu kaldır')}</div>`+fontSelect(o.font||p.font,"update('font',this.value)")+`<div class="row">${number('Boyut','size',o.size,8,600)}${number('Satır','line',o.line,.5,3,.05)}${number('Aralık','spacing',o.spacing,-.15,.5,.01)}</div><div class="row">${['left','center','right'].map(a=>btn('align-'+a,'',`update('align','${a}',true)`,o.align===a?'active':'')).join('')}${btn('bold','',`update('bold',!one().bold,true)`,o.bold?'active':'')}</div>`
 }
 if(o.kind==='block'){
 if(o.n>=socialStart)html+=field('Çizgi kalınlığı',`<input type="range" min="1" max="3.5" step=".1" value="${o.strokeWidth??1.8}" oninput="update('strokeWidth',+this.value)">`)
 else if(o.n<7||o.n>=16)html+=field('Değer',`<input value="${esc(o.text)}" oninput="update('text',this.value)">`)+field('Ek bilgi',`<input value="${esc(o.sub)}" oninput="update('sub',this.value)">`)
 if(o.n===7||o.n===8)html+=btn('chart-column','Grafiği düzenle','chartForm(one())','outline full')
 if((o.n===7||o.n===8)&&!o.labels)html+=field('Değerler · virgülle ayır',`<input value="${esc(o.series)}" oninput="update('series',this.value)">`)
 }
 if(o.color)html+=`<div class="row">${[2,3,1].map(k=>`<button style="background:${p.colors[k]};width:32px;height:32px;border:1px solid #ddd" onclick="update('color',${k},true)"></button>`).join('')}<input type="color" value="${p.colors[o.color]||o.color}" onchange="update('color',this.value,true)"></div>`
 html+=`<div class="row">${number('X','x',o.x)}${number('Y','y',o.y)}</div>`
 if(o.kind!=='group')html+=`<div class="row">${number('Genişlik','w',o.w,5)}${o.kind==='text'?'':number('Yükseklik','h',o.h,5)}</div>`
 if(o.kind==='media'||o.n===10&&o.kind==='block')html+=number('Köşe yarıçapı','radius',o.radius||0,0,700)
 html+=`<label><input type="checkbox" ${o.shadow?'checked':''} onchange="update('shadow',this.checked)"> Gölge</label><div class="row">${btn('align-center-vertical','','centerObject(0)','','Yatay ortala')}${btn('align-center-horizontal','','centerObject(1)','','Dikey ortala')}${btn('arrow-up','','stack(1)','','Öne al')}${btn('arrow-down','','stack(-1)','','Arkaya al')}</div>`
 }}
 html=inspectorTabs()+(layersOpen?layerList():html)
 panel.innerHTML=html;paint();panel.scrollTop=scroll
}
function palette(i){slide().colors=copy(palettes()[i]);delete slide().bg;templateChoice=-1;commit();refresh();library()}
function applyAll(c){project.colors=copy(c);project.slides.forEach(s=>{delete s.bg;delete s.colors});templateChoice=-1;commit();refresh();library()}
function selectLayer(i,multi){const id=items()[i].id;selected=multi?(selected.includes(id)?selected.filter(v=>v!==id):[...selected,id]):[id];attach();inspect()}
function centerObject(i){const o=one(),r=layer.findOne('#'+o.id).getClientRect({relativeTo:layer});if(i)o.y+=H/2-r.y-r.height/2;else o.x+=W/2-r.x-r.width/2;commit();refresh()}
function stack(n){let i=items().indexOf(one()),j=i+n;if(items()[j]){[items()[i],items()[j]]=[items()[j],items()[i]];commit();refresh()}}
function groupItems(){
 if(sel().some(o=>o.locked||o.kind==='group'))return toast('Önce kilidi veya grubu çöz.')
 const children=sel(),x=Math.min(...children.map(o=>o.x)),y=Math.min(...children.map(o=>o.y))
 slide().items=items().filter(o=>!children.includes(o))
 children.forEach(o=>{o.x-=x;o.y-=y})
 const g=item('group',x,y,0,0,{children});items().push(g);selected=[g.id];commit();refresh()
}
function ungroup(){
 const g=one(),rad=g.angle*Math.PI/180
 selected=g.children.map(o=>{let x=o.x,y=o.y;o.x=g.x+x*Math.cos(rad)-y*Math.sin(rad);o.y=g.y+x*Math.sin(rad)+y*Math.cos(rad);o.angle+=g.angle;return o.id})
 items().splice(items().indexOf(g),1,...g.children);commit();refresh()
}
function removeSelection(){slide().items=items().filter(o=>o.locked||!selected.includes(o.id));selected=[];commit();refresh()}
function duplicate(){clip=copy(sel());pasteItems()}
function pasteItems(){if(!clip.length)return;selected=copy(clip).map(o=>{o.id=uid();o.x+=30;o.y+=30;if(o.children)o.children.forEach(c=>c.id=uid());items().push(o);return o.id});commit();refresh()}
const typing=()=>dialog.open||['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)
document.onpaste=e=>{if(!project||typing())return;if(e.clipboardData.files.length)importMany(e.clipboardData.files);else if(clip.length)pasteItems();else if(e.clipboardData.getData('text/plain')){insert(1,2);update('text',e.clipboardData.getData('text/plain'),true)}}
document.onkeydown=e=>{
 if(!project||typing())return
 const k=e.key.toLowerCase()
 if(e.metaKey||e.ctrlKey){
 if(e.altKey&&['c','v'].includes(e.code==='KeyC'?'c':e.code==='KeyV'?'v':k))picker(e.code==='KeyV'||k==='v')
 else if(k==='z')undo(e.shiftKey?1:-1)
 else if(k==='d')duplicate()
 else if(k==='c'){clip=copy(sel());return}
 else if(k==='g'&&sel().length>1)groupItems()
 else if(k==='s')save()
 else return
 }else if(k==='backspace'||k==='delete')removeSelection()
 else if(k==='escape'){selected=[];refresh()}
 else if(k.startsWith('arrow')){
 const d=(e.shiftKey?10:1)*(['arrowup','arrowleft'].includes(k)?-1:1)
 sel().filter(o=>!o.locked).forEach(o=>o[['arrowup','arrowdown'].includes(k)?'y':'x']+=d);commit('move');refresh()
 }else return
 e.preventDefault()
}
Promise.all([document.fonts.load('40px "Archivo Black"','İşAa'),document.fonts.load('40px Unbounded','İşAa'),...logos.map((_,i)=>load('logo'+i,logoSrc(i)))]).then(()=>choose(null)).catch(()=>{welcome();toast('Bazı logolar yüklenemedi.')})


function highlight(color){
 const t=$('#content')
 if(t.selectionStart===t.selectionEnd)return toast('Önce metin alanında bir kelime seç.')
 update('highlight',[t.selectionStart,t.selectionEnd,color])
}

themes.push(
 ['Kobalt','#203fe1','#fffdf5','#b9ceff'],['Limon','#ecf6a4','#1e2a16','#586536'],
 ['Lavanta','#e8dff7','#2d1939','#705989'],['Kiremit','#a13f28','#fff3da','#ffceb7'],
 ['Mürekkep','#101f35','#f3efe6','#a4bddd'],['Gül','#f6dce1','#411b31','#93566d'],
 ['Espresso','#30231f','#fff2df','#c2a88c'],['Sis','#e4e8e7','#16282b','#576c71'],
 ['Erik','#321c45','#f9e7ff','#c5a2e4'],['Mandarin','#ff652f','#211714','#652706'])
let templateChoice=-2
const palettes=()=>themes.concat(db.palettes||[])
const currentColors=()=>slide().colors||project.colors
const samePalette=(a,b)=>a.slice(1).join()===b.slice(1).join()
function newPalette(){
 const c=currentColors()
 modal('Özel palet',field('Palet adı','<input id="palname" placeholder="Örn. Stüdyo">')+
 `<div class="row dialogColors">${['Zemin','Başlık','Vurgu'].map((s,i)=>field(s,`<input type="color" id="c${i}" value="${i?c[i+1]:slide().bg||c[1]}" oninput="demoColors()">`)).join('')}</div><div class="paletteDemo">Markanın<br><span>renkleri.</span></div>`+btn('plus','Kaydet ve bu sayfaya uygula','addPalette()','full primary'))
 demoColors()
}
function demoColors(){
 const e=$('.paletteDemo')
 e.style.background=$('#c0').value;e.style.color=$('#c1').value;e.firstElementChild.nextElementSibling.style.color=$('#c2').value
}
function addPalette(){
 const name=$('#palname').value.trim()
 if(!name)return $('#palname').focus()
 if(palettes().some(c=>c[0]===name)){const t=$('#palname');t.setCustomValidity('Bu isim zaten var.');t.oninput=()=>t.setCustomValidity('');return t.reportValidity()}
 ;(db.palettes??=[]).push([name,...[0,1,2].map(i=>$('#c'+i).value)])
 dialog.close();palette(palettes().length-1);$('#inspect .active')?.scrollIntoView({block:'nearest'})
}
let onlyStars=false
const posters=[
 ['Grafit','#59606b','#030305','#e6e5e1'],
 ['Mürekkep kırmızı','#ed0905','#070407','#ffdfc9'],
 ['Fosfor','#08100f','#85bd08','#d6f291'],
 ['Afiş','#ee0b05','#050407','#f2eceb']
]
themes.push(...posters)
function poster(n){
 const line=(s,x,y,size,color=2,font='Archivo Black',spacing=-.064)=>({...txt(s,y,size,color,1040-x,x),align:'left',font,spacing,line:1})
 const sets=[
 [line('Self',145,436,227),line('Hosted',145,610,227),line('TOOLS FOR DEVELOPERS',157,849,31,3,'Helvetica Neue',.055)],
 [line('Ink',85,326,243,2,'Unbounded'),line('Trap',85,549,243,2,'Unbounded'),line('Fonts.',85,772,243,2,'Unbounded')],
 [line('Free',103,364,297),line('Mock',103,595,297),line('Ups.',103,826,297)],
 [line('Sites',86,324,302,3),line('Desig',86,565,302),line('ners.',86,771,302),{...line('FOR',830,556,57,3),angle:-13}]
 ]
 return {items:sets[n-13],grain:[.62,.09,.22,.1][n-13],frame:true}
}
let noise
function texture(){
 if(noise)return noise
 noise=document.createElement('canvas');noise.width=noise.height=384
 const c=noise.getContext('2d'),d=c.createImageData(384,384)
 let seed=13
 for(let i=0;i<d.data.length;i+=4){
 seed=(Math.imul(seed,1664525)+1013904223)>>>0
 d.data[i]=d.data[i+1]=d.data[i+2]=seed>>>31?255:0
 d.data[i+3]=(seed>>>23)&255
 }
 c.putImageData(d,0,0);return noise
}
function star(i){
 const set=new Set(db.stars||[])
 if(set.has(i))set.delete(i);else set.add(i)
 db.stars=[...set];save()
 const y=$('#lib').scrollTop;library(0);$('#lib').scrollTop=y
}
function choice(i){
 if(templateChoice>=0)return palettes()[templateChoice]
 if(templateChoice===-2&&i===18)return galleryPalette
 return templateChoice===-2&&i>=13&&i<=16?posters[i-13]:currentColors()
}
function templateLibrary(lib){
 const list=palettes(),stars=db.stars||[]
 const order=[18,17,13,14,15,16,...Array.from({length:13},(_,i)=>i)].filter(i=>!onlyStars||stars.includes(i))
 lib.innerHTML+=savedTemplates()+`<select aria-label="Şablon paleti" onchange="templateChoice=+this.value;library()"><option value="-2">Özgün renkler</option><option value="-1" ${templateChoice===-1?'selected':''}>Sayfayla aynı</option>${list.map((p,i)=>`<option value="${i}" ${i===templateChoice?'selected':''}>${esc(p[0])}</option>`).join('')}</select>
 <div class="row filters">${btn('','Tümü','onlyStars=false;library()',onlyStars?'':'active')}${btn('star','Favoriler','onlyStars=true;library()',onlyStars?'active':'')}</div>
 ${order.length?'':'<p>Şablonun yıldızına basarak favorilerine ekle.</p>'}
 <div class="tiles">${order.map(i=>`<div class="tile preset" draggable="true" ondragstart="event.dataTransfer.setData('asset','[0,${i}]')" onclick="insert(0,${i})"><img draggable="false" src="${thumb({...project,colors:choice(i),slides:[sizedTemplate(i)]},0,180)}">${templates[i]}<button title="${stars.includes(i)?'Favorilerden çıkar':'Favorilere ekle'}" class="star ${stars.includes(i)?'chosen':''}" onclick="event.stopPropagation();star(${i})">${icon('star')}</button></div>`).join('')}</div>`
 paint()
}
function slug(target=project){
 const lines=[]
 function scan(items){for(const o of items){if(o.kind==='text')lines.push(o.text);if(o.children)scan(o.children)}}
 scan(target.slides[0].items)
 return slugText(lines.join(' '))||slugText(target.name)||'carousel'
}
function slugText(s){
 return s.toLocaleLowerCase('tr-TR').normalize('NFD').replaceAll('ı','i').replace(/[\u0300-\u036f'’‘]/g,'').replace(/[^a-z0-9]+/g,'-').slice(0,100).replace(/^-+|-+$/g,'')
}
function exportMenu(){
 const can=project.slides.length>1
 const issues=checks()
 const preview=can?`
  <div class="motion" style="aspect-ratio:${W}/${H};--ratio:${W/H}">
   ${[0,1].map(i=>`<img src="${thumb(project,i,600)}">`).join('')}
  </div>
  <p>İkinci sayfa 5 saniyede üç kez kapağın üzerine kayar. Sonraki sayfalar PNG olarak kalır.${W%2||H%2?' MP4 için tek sayılı kenarlara bir piksel eklenir.':''}</p>
  ${btn('film','Hareketli kapak · MP4 + PNG','output(true)','primary full')}`
  :'<p>Hareketli kapak için ikinci bir sayfa ekle.</p>'
 modal('Dışa aktar',`<div class="export-options">
  ${btn('list-checks',issues.length?issues.length+' uyarıyı incele':'Kontrol tamamlandı','audit()','outline full')}
  <p>Ciktilar / ${esc(profile.folder)} / ${slug()}</p>
  ${preview}
  ${btn('image','Tüm sayfalar · PNG','output()','outline full')}
 </div>`)
 if(can)document.querySelector('.motion img+img').animate([...offsets,0].map(x=>({transform:`translateX(-${x/1080*100}%)`,easing:'steps(1,end)'})),{duration:5000,iterations:Infinity})

}

