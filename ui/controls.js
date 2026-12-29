// Keep real form fields for validation, accessibility and application bindings.
;(()=>{
 const selector='select:not([multiple]),input[type=date],input[type=time],input[type=color]'
 let active
 function syncSlider(n){
  if(!n.matches('input[type=range]'))return
  const low=Number(n.min||0),high=Number(n.max||100)
  n.style.setProperty('--amount',100*(n.valueAsNumber-low)/(high-low||1)+'%')
  const label=n.closest('label')
  if(label)label.dataset.rangeValue=n.value
 }
 function stepper(input){
  if(input.closest('.numberWrap')||!input.isConnected)return
  const wrap=document.createElement('span'),buttons=document.createElement('span')
  wrap.className='numberWrap'
  input.before(wrap);wrap.append(input,buttons)
  for(const up of [true,false]){
   const b=document.createElement('button')
   b.type='button';b.tabIndex=-1;b.title=up?'Artır':'Azalt'
   b.innerHTML=`<svg viewBox="0 0 12 7" fill="none" aria-hidden="true"><path d="${up?'M2 5L6 1.5 10 5':'M2 2L6 5.5 10 2'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>`
   b.onmousedown=e=>e.preventDefault()
   b.onclick=e=>{
    e.preventDefault()
    if(input.disabled||input.readOnly)return
    const v=input.value
    if(up)input.stepUp();else input.stepDown()
    if(input.value!==v)for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}))
   }
   buttons.append(b)
  }
 }
 function prepare(root){
  if(root.nodeType!==1)return
  if(root.matches('input[type=number]'))stepper(root)
  root.querySelectorAll('input[type=number]').forEach(stepper)
  syncSlider(root)
  root.querySelectorAll('input[type=range]').forEach(syncSlider)
 }
 prepare(document.body)
 new MutationObserver(records=>{
  for(const r of records)r.addedNodes.forEach(prepare)
  if(active&&(!active.field.isConnected||!active.box.isConnected))close(false)
 }).observe(document.body,{subtree:true,childList:true})
 document.addEventListener('input',e=>syncSlider(e.target),true)
 function close(focus=true){
  if(!active)return
  const {box,field}=active;active=null
  box.remove();field.classList.remove('controlOpen')
  field.removeAttribute('aria-controls');field.removeAttribute('aria-expanded')
  if(focus&&field.isConnected)field.focus({preventScroll:true})
 }
 function position(){
  if(!active)return
  const {field,box}=active,r=field.getBoundingClientRect()
  const below=innerHeight-r.bottom-12,above=r.top-12
  const pad=box.querySelector('.swatchPad')
  if(pad)pad.style.height=Math.min(130,Math.max(79,Math.max(above,below)-190))+'px' 
  const down=below>=Math.min(box.scrollHeight+4,320)||below>=above
  box.style.maxHeight=Math.min(340,Math.max(86,down?below:above))+'px'
  box.style.left=Math.max(8,Math.min(r.left,innerWidth-box.offsetWidth-9))+'px'
  box.style.top=Math.max(8,down?r.bottom+5:r.top-box.offsetHeight-5)+'px'
 }
 function open(field){
  if(active?.field===field)return close()
  close(false)
  const box=document.createElement('div')
  box.id='controlOptions';box.className='controlsPopup'
  if(box.showPopover)box.popover='manual'
  ;(field.closest('dialog')||document.body).append(box)
  field.classList.add('controlOpen');field.setAttribute('aria-expanded','true');field.setAttribute('aria-controls',box.id)
  field.focus({preventScroll:true})
  const state=active={box,field}
  const set=value=>{
   const old=field.value,index=field.selectedIndex
   if(field.tagName==='SELECT')field.selectedIndex=value
   else field.value=value
   close()
   if(old!==field.value||index!==field.selectedIndex){
    for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
   }
  }
  box.style.width=(field.type==='color'?269:field.type==='date'?292:field.type==='time'?194:Math.max(170,field.offsetWidth))+'px'
  box.addEventListener('click',e=>e.stopPropagation())
  box.addEventListener('input',e=>e.stopPropagation())
  box.addEventListener('change',e=>e.stopPropagation())
  box.addEventListener('submit',e=>e.preventDefault())
  if(field.type==='date')calendarPopup(state,set)
  else if(field.type==='time')timePopup(state,set)
  else if(field.type==='color')colorPopup(state,set)
  else selectPopup(state,set)
  box.querySelectorAll('button').forEach(b=>b.type='button')
  box.showPopover?.()
  position()
  state.init?.()
 }
 function selectPopup(state,set){
  const {field,box}=state
  box.setAttribute('role','listbox')
  const list=Array.from(field.options,(o,i)=>{
   const b=document.createElement('button')
   b.setAttribute('role','option');b.setAttribute('aria-selected',o.selected)
   b.disabled=o.disabled;b.hidden=o.hidden
   if(o.parentElement.tagName==='OPTGROUP'&&!o.previousElementSibling){
    const heading=document.createElement('small')
    heading.textContent=o.parentElement.label;heading.style.padding='8px 10px'
    box.append(heading)
   }
   b.textContent=o.label
   if(o.selected)b.insertAdjacentHTML('beforeend','<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m4 10 4 4 8-9"/></svg>')
   b.onclick=()=>set(i)
   box.append(b)
   return b
  }).filter(b=>!b.disabled&&!b.hidden)
  let cursor=Math.max(0,list.findIndex(b=>b.ariaSelected==='true'||b.getAttribute('aria-selected')==='true')),query='',last=0
  function point(i){
   if(!list.length)return
   list[cursor]?.classList.remove('pointed')
   cursor=Math.max(0,Math.min(i,list.length-1))
   const b=list[cursor];b.classList.add('pointed')
   b.focus({preventScroll:true})
   if(b.offsetTop<box.scrollTop)box.scrollTop=b.offsetTop-5
   if(b.offsetTop+b.offsetHeight>box.scrollTop+box.clientHeight)box.scrollTop=b.offsetTop+b.offsetHeight-box.clientHeight+5
  }
  state.init=()=>point(cursor)
  state.keys=e=>{
   const steps={ArrowDown:cursor+1,ArrowUp:cursor-1,Home:0,End:list.length-1,PageDown:cursor+7,PageUp:cursor-7}
   if(Object.hasOwn(steps,e.key))point(steps[e.key])
   else if(['Enter',' '].includes(e.key))list[cursor]?.click()
   else if(e.key.length===1&&!e.metaKey&&!e.ctrlKey){
    query=(Date.now()-last<700?query:'')+shelfFold(e.key)
    last=Date.now()
    const i=list.findIndex(b=>shelfFold(b.textContent).startsWith(query))
    if(i>=0)point(i)
   }
   e.preventDefault()
  }
 }
 function calendarPopup(state,set){
  const {field,box}=state
  let view=day(field.value||today())
  function render(){
   const first=new Date(view.getFullYear(),view.getMonth(),1)
   const count=new Date(view.getFullYear(),view.getMonth()+1,0).getDate()
   box.innerHTML=`<div class="row spread"><button type="button" aria-label="Önceki ay">‹</button><b>${fmt(dateKey(first),{month:'long',year:'numeric'})}</b><button type="button" aria-label="Sonraki ay">›</button></div>
   <div class="calGrid">${['Pt','Sa','Ça','Pe','Cu','Ct','Pa'].map(s=>`<small>${s}</small>`).join('')}${'<span></span>'.repeat((first.getDay()+6)%7)}</div>
   <div class="popupFoot"><button type="button">Temizle</button><button type="button">Bugün</button></div>`
   const grid=box.querySelector('.calGrid')
   for(let i=1;i<=count;i++){
    const d=dateKey(new Date(first.getFullYear(),first.getMonth(),i))
    const b=document.createElement('button');b.type='button';b.textContent=i
    b.setAttribute('aria-selected',field.value===d);b.setAttribute('aria-label',d)
    if(d===today())b.className='now'
    b.onclick=()=>set(d);grid.append(b)
   }
   box.querySelectorAll('.row button').forEach((b,i)=>b.onclick=()=>{view=new Date(first.getFullYear(),first.getMonth()+(i?1:-1),1);render();position();box.querySelectorAll('.row button')[i].focus()})
   box.querySelectorAll('.popupFoot button').forEach((b,i)=>b.onclick=()=>set(i?today():''))
  }
  render()
  state.init=()=>box.querySelector('[aria-selected=true],.now')?.focus({preventScroll:true})
  state.keys=e=>{
   const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:7,ArrowUp:-7}[e.key]
   if(!delta||!e.target.closest('.calGrid'))return
   e.preventDefault()
   view=shift(day(e.target.getAttribute('aria-label')),delta)
   render();position();box.querySelector('[aria-label="'+dateKey(view)+'"]').focus({preventScroll:true})
  }
 }
 function timePopup(state,set){
  const {field,box}=state
  const parts=(field.value||'12:00').split(':')
  box.innerHTML='<div class="timeCols"><small>Saat</small><small>Dakika</small><div></div><div></div></div><div class="popupFoot"><button>Vazgeç</button><button class="primary">Uygula</button></div>'
  const cols=box.querySelectorAll('.timeCols div')
  cols.forEach((col,k)=>{
   for(let i=0;i<(k?60:24);i++){
    const str=String(i).padStart(2,'0'),b=document.createElement('button')
    b.textContent=str;b.setAttribute('aria-selected',str===parts[k])
    b.onclick=()=>{col.querySelector('[aria-selected=true]')?.setAttribute('aria-selected','false');b.setAttribute('aria-selected','true');parts[k]=str}
    col.append(b)
   }
  })
  state.init=()=>{cols.forEach(c=>c.scrollTop=c.querySelector('[aria-selected=true]')?.offsetTop-c.offsetTop-65);cols[0].querySelector('[aria-selected=true]')?.focus({preventScroll:true})}
  state.keys=e=>{
   if(!['ArrowDown','ArrowUp'].includes(e.key))return
   e.preventDefault()
   const b=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling
   if(b?.tagName==='BUTTON'){b.focus();b.click()}
  }
  box.querySelector('.popupFoot button').onclick=()=>close()
  box.querySelector('.primary').onclick=()=>set(parts.join(':'))
 }
 function colorPopup(state,set){
  const {field,box}=state
  box.style.padding='13px'
  box.innerHTML=`<div class="swatchPad"><i></i></div><input type="range" class="hue" min="0" max="360" aria-label="Renk tonu">
  <div class="hexRow"><i></i><input aria-label="HEX renk kodu" maxlength="7" spellcheck="false"></div><div class="swatchList"></div>
  <div class="popupFoot"><button>Vazgeç</button><button class="primary">Uygula</button></div>`
  const pad=box.querySelector('.swatchPad'),hue=box.querySelector('.hue'),hex=box.querySelector('.hexRow input'),ok=box.querySelector('.primary')
  let s,v
  function paintColor(value){
   if(value){
    const [r,g,b]=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255)
    v=Math.max(r,g,b)
    const d=v-Math.min(r,g,b)
    s=v?d/v:0
    hue.value=d?((v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360:0
   }else{
    value='#'+[5,3,1].map(n=>{
     const k=(n+hue.valueAsNumber/60)%6
     return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0')
    }).join('')
   }
   pad.style.background=`linear-gradient(transparent,#000),linear-gradient(to right,#fff,transparent),hsl(${hue.value} 100% 50%)`
   pad.firstChild.style.left=s*100+'%';pad.firstChild.style.top=(1-v)*100+'%'
   box.querySelector('.hexRow i').style.background=value
   hex.value=value.toUpperCase();ok.disabled=false
  }
  const move=e=>{
   const r=pad.getBoundingClientRect()
   s=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))
   v=1-Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))
   paintColor()
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);move(e)}
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))move(e)}
  hue.oninput=()=>paintColor()
  hex.oninput=()=>{
   ok.disabled=!/^#?[a-f0-9]{6}$/i.test(hex.value)
   if(!ok.disabled)paintColor('#'+hex.value.replace('#',''))
  }
  for(const c of new Set([field.value,...(project?currentColors():db.kit.colors).slice(1),'#ffffff','#131c19','#164f40','#cef58c','#f78662','#3954dd'])){
   const b=document.createElement('button');b.style.background=c;b.title=c;b.setAttribute('aria-label',c);b.onclick=()=>paintColor(c);box.querySelector('.swatchList').append(b)
  }
  box.querySelector('.popupFoot button').onclick=()=>close()
  ok.onclick=()=>set(hex.value)
  state.keys=e=>{if(e.key==='Enter'&&e.target===hex){e.preventDefault();ok.click()}}
  state.init=()=>{hex.focus({preventScroll:true});hex.select()}
  paintColor(field.value)
 }
 document.addEventListener('pointerdown',e=>{
  if(active&&!active.box.contains(e.target)&&e.target!==active.field)close(false)
 },true)
 document.addEventListener('mousedown',e=>{
  if(e.button===0&&e.target.matches(selector))e.preventDefault()
 },true)
 document.addEventListener('click',e=>{
  if(e.target.matches(selector)&&!e.target.disabled){
   e.preventDefault();e.stopPropagation();open(e.target)
  }
 },true)
 document.addEventListener('keydown',e=>{
  if(active){
   e.stopPropagation()
   if(e.key==='Escape'){e.preventDefault();close();return}
   if(e.key==='Tab'){
    if(active.field.tagName==='SELECT'){close();return}
    const nodes=[...active.box.querySelectorAll('input,button:enabled')]
    if(e.target===nodes[e.shiftKey?0:nodes.length-1])close()
    return
   }
   active.keys?.(e);return
  }
  if(!e.target.matches?.(selector)||e.target.disabled)return
  if(['Enter',' ','F4'].includes(e.key)||e.target.tagName==='SELECT'&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault();e.stopPropagation();open(e.target)
  }
 },true)
 document.addEventListener('scroll',e=>{if(active&&!active.box.contains(e.target))close(false)},true)
 window.addEventListener('resize',()=>close(false))
 window.addEventListener('blur',()=>close(false))
 dialog.addEventListener('close',()=>{if(active&&!dialog.open)close(false)})
})()
