'use strict'
const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,p)=>a+(b-a)*p
const turn=a=>((a+180)%360+360)%360-180
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const portrait=matchMedia('(max-aspect-ratio:1/1), (max-width:600px) and (min-height:520px)')
const formats=new Map()
function clock(city,ms){
 const zone=city[3]
 if(!formats.has(zone)){
  try{formats.set(zone,new Intl.DateTimeFormat('ru-RU',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}))}
  catch{return '—'}
 }
 return formats.get(zone).format(ms)
}
const known='Нью-Йорк|Лондон|Каир|Париж|Москва|Санкт-Петербург|Рим|Токио|Пекин|Дубай|Стамбул|Чикаго|Сидней|Сеул|Сингапур|Мадрид|Берлин|Мехико|Дели|Кейптаун|Сан-Франциско|Монреаль|Мумбаи|Торонто|Ванкувер|Лиссабон|Дакар|Найроби|Лима|Буэнос-Айрес|Гонолулу|Шанхай|Лос-Анджелес|Перт|Афины|Бангкок|Гонконг|Джакарта|Тегеран|Казань|Владивосток|Новосибирск|Астана|Алматы|Ереван|Тбилиси|Баку|Минск|Ташкент|Киев|Дублин|Осло|Вена|Прага|Бостон|Майами|Рио-де-Жанейро|Сан-Паулу|Сантьяго|Хельсинки|Сиэтл|Тайбэй|Мельбурн|Варшава|Касабланка|Хабаровск|Иркутск|Екатеринбург|Пхукет|Амстердам|Рейкьявик|Копенгаген|Денвер|Веллингтон|Окленд|Тунис|Стокгольм|Брисбен|Даллас|Вашингтон|Ханой|Катманду|Каракас|Мале|Осака|Анкара|Эр-Рияд|Калькутта|Бангладеш|Карачи|Улан-Батор|Панама|Богота|Сиань|Манила|Саппоро|Атланта'.split('|')
const major=known.map(name=>places.find(c=>c[0]===name)).filter(Boolean)
function solarHeight(c,s){
 const v=vector(c[1],c[2])
 return v[0]*s[0]+v[1]*s[1]+v[2]*s[2]
}
const defaults=[major.find(c=>c[0]==='Москва'),major.find(c=>c[0]==='Нью-Йорк')]
const main={el:$('#mainWorld'),ms:Date.now(),glass:0}
const demo={el:$('#demoWorld'),ms:Date.now(),glass:0}
const keyOf=c=>[c[1],c[2],c[3],c[4]].join('/')
let pair=defaults,custom=false
try{
 const config=JSON.parse(localStorage.getItem('terra.pair')||'{}')
 const cities=config.keys?.map(k=>places.find(c=>keyOf(c)===k))
 if(cities?.length===2&&cities.every(Boolean)&&cities[0]!==cities[1]){
  pair=cities
  custom=true
 }
}catch{}
function persist(){
 try{
  localStorage.setItem('terra.pair',JSON.stringify({keys:custom?pair.map(keyOf):[]}))
  localStorage.removeItem('terra.city')
 }catch{}
}
let W,H,small,scrollFrame=0,progress=0
function makeLabels(w){
 const layer=w.el.querySelector('.pins')
 layer.replaceChildren()
 for(const city of w.pins){
  const dot=document.createElement('div')
  dot.className='pin'
  dot.innerHTML='<i></i><button type="button" class="label"><span></span><time></time></button>'
  const label=dot.lastElementChild
  label.querySelector('span').textContent=city[0]
  label.onclick=()=>activatePin(w,city)
  dot.onpointerdown=e=>e.stopPropagation()
  dot.onclick=e=>{if(e.target===dot)activatePin(w,city)}
  layer.append(dot)
 }
}
function activatePin(w,city){
 fly(w,centerOn(w,city))
 if(w===main)$('.restore').hidden=false
}
function drawArc(w){
 const path=w.el.querySelector('.route path')
 if(w.pins.length!==2){path.removeAttribute('d');return}
 const [a,b]=w.pins.map(c=>project(c,w.lat,w.lon))
 const angle=Math.acos(clamp(a.reduce((sum,v,i)=>sum+v*b[i],0),-1,1))
 let d='',pen=false
 if(angle>.005&&angle<Math.PI-.001)for(let i=0;i<=96;i++){
  const u=i/96
  const [x,y,z]=a.map((v,k)=>(v*Math.sin((1-u)*angle)+b[k]*Math.sin(u*angle))/Math.sin(angle))
  if(z<0){pen=false;continue}
  const lift=1+.052*Math.sin(Math.PI*u)*z*z
  d+=(pen?'L':'M')+(x*lift).toFixed(4)+' '+(y*lift).toFixed(4)
  pen=true
 }
 path.setAttribute('d',d)
}
function labels(w){
 const r=w.r,deskView=w===main?smooth((progress-.14)/.71):0
 drawArc(w)
 const occupied=[]
 const nodes=w.el.querySelector('.pins').children
 const firstLeft=small?9:W*(w===main?.39:.455)
 const firstTop=w===demo?(small?w.y-r-8:H*.06):(small?intro.offsetTop+intro.offsetHeight+5:H*.145)
 const left=mix(firstLeft,Math.max(6,w.x-r),deskView)
 const right=mix(W-10,Math.min(W-6,w.x+r),deskView)
 const top=mix(firstTop,w.y-r*.92,deskView)
 const bottom=mix(w===demo?$('#time').clientHeight-10:H*(small?.885:.92),w.y+r*.89,deskView)
 const coords=w.pins.map(c=>project(c,w.lat,w.lon))
 const onGlass=w===main&&deskView>.95
 w.pins.forEach((city,i)=>{
  const dot=nodes[i],line=dot.firstElementChild,label=dot.lastElementChild
  const [a,b,z]=coords[i]
  const x=w.x+r*a,y=w.y+r*b
  dot.hidden=z<.07||x<left-3||x>right+3||y<top-12||y>bottom+5
  if(dot.hidden)return
  dot.style.left=(1+a)*50+'%'
  dot.style.top=(1+b)*50+'%'
  const time=clock(city,w.ms)
  if(label.lastElementChild.textContent!==time)label.lastElementChild.textContent=time
  const width=label.offsetWidth,height=label.offsetHeight
  const pad=small?6:11
  const sign=i===1?1:-1
  let position
  for(const factor of [sign,-sign,1.7*sign,-1.7*sign]){
   const ty=clamp(y+factor*(height*.65+Math.min(38,r*.09)),top+height/2,bottom-height/2)
   const along=(Math.abs(ty-w.y)+height/2)/r
   const inside=r*Math.sqrt(Math.max(0,.97-along*along))
   if(onGlass&&inside<width/2)continue
   const lo=mix(left,w.x-inside,deskView),hi=mix(right,w.x+inside,deskView)
   const tx=clamp(x+(a>.25?-1:1)*Math.min(48,r*.15),lo+width/2,hi-width/2)
   if(Math.abs(tx-x)<width/2+5&&Math.abs(ty-y)<height/2+4)continue
   const [otherX,otherY,otherZ]=coords[1-i]
   if(otherZ>.07&&Math.abs(tx-w.x-r*otherX)<width/2+6&&Math.abs(ty-w.y-r*otherY)<height/2+5)continue
   if(occupied.some(([u,v,l,h])=>Math.abs(tx-u)<(l+width)/2+pad&&Math.abs(ty-v)<(height+h)/2+pad))continue
   position=[tx,ty,width,height]
   break
  }
  if(!position){dot.hidden=true;return}
  occupied.push(position)
  const dx=position[0]-x,dy=position[1]-y
  label.style.left=(dx-width/2+dot.offsetWidth/2)+'px'
  label.style.top=(dy-height/2+dot.offsetWidth/2)+'px'
  line.style.width=Math.max(0,Math.hypot(dx,dy)-height*.67)+'px'
  line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
 })
 if(w===main){
  const away=$('#otherSide')
  const hidden=w.pins.filter((_,i)=>nodes[i].hidden)
  away.hidden=!onGlass||!hidden.length
  if(!away.hidden){
   const city=hidden[0]
   away.textContent=city[0]+' · '+clock(city,w.ms)+'  ↻'
   away.setAttribute('aria-label','Повернуть к городу '+city[0])
   away.onclick=()=>fly(w,centerOn(w,city))
  }
 }
}
function paint(w,moving=false){
 if(!w.r)return
 labels(w)
 w.draw?.(w.lat,w.lon,sunAt(w.ms),w.glass,moving)
}
function positionWorld(w,x,y,r){
 Object.assign(w,{x,y,r})
 Object.assign(w.el.style,{width:2*r+'px',height:2*r+'px',left:x-r+'px',top:y-r+'px'})
}
function visibility(el,v){
 el.style.opacity=v
 el.style.visibility=v<.01?'hidden':'visible'
 el.inert=v<.45
}
const stage=$('.stage'),story=$('.story'),desk=$('.desk'),intro=$('.intro'),reveal=$('.reveal')
let range,tableTurn
// Keep the same zoom path. Only turn the sphere if the close-up hides a city.
function followPair(t){
 if(!tableTurn&&t>0&&progress<=0){
  const start={lat:main.lat,lon:main.lon}
  const target=framing(demo)
  const visibilityAt=view=>Math.min(...pair.map(c=>project(c,view.lat,view.lon)[2]))
  const visible=visibilityAt(start)
  if(visible<.35&&visibilityAt(target)>visible+.05)tableTurn={start,target}
 }
 if(!tableTurn)return false
 const {start,target}=tableTurn
 const f=smooth((t-.04)/.9)
 const lat=mix(start.lat,target.lat,f),lon=start.lon+turn(target.lon-start.lon)*f
 const rotated=lat!==main.lat||lon!==main.lon
 Object.assign(main,{lat,lon})
 if(t===0)tableTurn=null
 return rotated
}
function scrollScene(){
 scrollFrame=0
 scrollMaterials()
 const raw=clamp(-story.getBoundingClientRect().top/range)
 const t=reduced.matches?Number(raw>.45):smooth((raw-.025)/.82)
 if(t===progress&&main.r)return
 const rotated=followPair(t)
 progress=t
 const scale=small?Math.min(H*.72/941,W*.88/550,(H-reveal.offsetHeight-H*.09)/664):Math.min(H*1.08/941,W*1.1/1672)
 const k=scale*1672
 const endX=small?W*.5:W*.318,endY=small?Math.min(H*.31,H-reveal.offsetHeight-H*.09-390*scale):H*.43
 const endR=scale*273
 const startR=small?Math.min(W*.664,H*.39):Math.min(W*.472,H*.88)
 const startY=small?Math.max(H*.414,intro.offsetTop+intro.offsetHeight+16)+startR:H*.117+startR
 const radius=mix(startR,endR,t),x=mix(W*(small?.5:.718),endX,t),y=mix(startY,endY,t)
 positionWorld(main,x,y,radius)
 const relative=radius/endR
 Object.assign(desk.style,{width:k*relative+'px',left:x-504*scale*relative+'px',top:y-373*scale*relative+'px',opacity:smooth((t-.23)/.69)})
 main.glass=t
 main.el.style.setProperty('--reflection',smooth((t-.55)/.45))
 main.el.style.setProperty('--shade',small?0:(1-t)*.52)
 main.el.style.setProperty('--pin-font',mix(small?clamp(W*.0375,13,19):clamp(W*.0129,14,26),clamp(endR*.07,11.5,18),t)+'px')
 main.el.style.setProperty('--point',mix(small?8:10,clamp(endR*.032,6,9),t)+'px')
 main.el.querySelector('.route').style.opacity=1-smooth(t/.65)
 visibility(intro,1-smooth(t/.29))
 visibility($('.hints'),1-smooth(t/.17))
 visibility(reveal,smooth((t-.69)/.31))
 reveal.style.translate='0 '+(1-t)*60+'px'
 if(main.draw&&Math.abs((main.lastT??-1)-t)>.09||main.draw&&(t===1||t===0)){
  main.lastT=t
  paint(main)
 }else if(rotated)paint(main,true)
 else labels(main)
}
function layout(){
 W=stage.clientWidth;H=stage.clientHeight;small=portrait.matches
 range=story.offsetHeight-H
 progress=-1
 scrollScene()
 const time=$('#time'),copy=$('#time .copy')
 const available=time.clientHeight-copy.offsetHeight-copy.offsetTop
 const r=small?Math.min(W*.467,available*.463):Math.min(W*.258,time.clientHeight*.446)
 positionWorld(demo,W*(small?.5:.716),small?time.clientHeight-available/2:time.clientHeight*.51,r)
 paint(demo)
}
function centerOn(w,c){
 return {lat:clamp(c[1]-(w===main?28*(1-progress):0),-82,82),lon:c[2]}
}
// Frame both cities when possible. The clock buttons still work across hemispheres.
function framing(w){
 const [a,b]=pair
 const vec=[a,b].map(c=>vector(c[1],c[2]))
 const [x,y,z]=vec[0].map((v,i)=>v+vec[1][i])
 const midLat=Math.atan2(y,Math.hypot(x,z))/rad,midLon=Math.atan2(x,z)/rad
 if(w===demo){
  if(Math.hypot(x,y,z)<.7)return centerOn(w,a)
  return {lat:midLat,lon:midLon}
 }
 let best=Infinity,result
 for(let i=-30;i<=30;i+=3)for(let j=-64;j<=6;j+=3){
  const lon=midLon+i,lat=clamp(midLat+j,-85,85)
  const projected=pair.map(c=>project(c,lat,lon))
  const maxX=small?.615:.505
  if(projected.some(([u,v,k])=>k<.28||u<-.61||u>maxX||v>-.16||v<-.85))continue
  const score=projected.reduce((s,[u,v,k])=>s+(.48+v)**2+u*u*.28+(1-k)*.05,0)
  if(score<best){best=score;result={lat,lon}}
 }
 return result||centerOn(w,a)
}
function fly(w,target,instant=false){
 if(w===main)tableTurn=null
 cancelAnimationFrame(w.tween)
 const fromLat=w.lat,fromLon=w.lon,start=performance.now()
 const step=now=>{
  const p=instant||reduced.matches||fromLat==null?1:smooth((now-start)/920)
  w.lon=p===1?turn(target.lon):fromLon+turn(target.lon-fromLon)*p
  w.lat=p===1?target.lat:mix(fromLat,target.lat,p)
  paint(w,p<1)
  if(p<1)w.tween=requestAnimationFrame(step)
 }
 step(start)
}
function setPair(cities,selected,first=false){
 pair=cities;custom=selected
 if(!first)persist()
 main.pins=pair
 demo.pins=pair
 $('.heroPair').hidden=!custom
 $('.intro').classList.toggle('personal',custom)
 $('#verb').textContent=custom?'Изменить города':'Выбрать города'
 $('.restore').hidden=!custom
 for(const w of [main,demo])makeLabels(w)
 setupClocks()
 makeDay()
 for(const w of [main,demo]){
  const offscreen=w.el.parentElement.getBoundingClientRect()
  fly(w,framing(w),first||offscreen.bottom<0||offscreen.top>innerHeight)
 }
 layout()
}
function interact(w){
 const box=w.el
 let drag,queued
 const change=(dx,dy)=>{
  if(w===main)tableTurn=null
  cancelAnimationFrame(w.tween)
  w.lon=turn(w.lon+dx)
  w.lat=clamp(w.lat+dy,-85,85)
  if(w===main)$('.restore').hidden=false
  if(!queued)queued=requestAnimationFrame(()=>{queued=null;paint(w,!!drag)})
 }
 box.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  cancelAnimationFrame(w.tween)
  drag={x:e.clientX,y:e.clientY,moved:false}
  box.setPointerCapture(e.pointerId)
 })
 box.addEventListener('pointermove',e=>{
  if(!drag||!e.isPrimary)return
  if(!drag.moved&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<6)return
  const k=76/w.r
  change((drag.x-e.clientX)*k,(e.clientY-drag.y)*k)
  drag={x:e.clientX,y:e.clientY,moved:true}
 })
 box.addEventListener('lostpointercapture',()=>{drag=null;paint(w)})
 box.addEventListener('keydown',e=>{
  const delta={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,6],ArrowDown:[0,-6]}[e.key]
  if(delta){e.preventDefault();change(...delta)}
 })
}
const hours=$('#hours'),minute=60000
const dayFormats=new Map()
function dayIn(city,ms){
 const zone=city[3]
 if(!dayFormats.has(zone))dayFormats.set(zone,new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}))
 return dayFormats.get(zone).format(ms)
}
const dateLabel=new Intl.DateTimeFormat('ru',{day:'numeric',month:'short',timeZone:'UTC'})
const localDate=(city,ms)=>dateLabel.format(Date.parse(dayIn(city,ms)))
function wallMinute(city,ms){
 const [h,m]=clock(city,ms).split(':').map(Number)
 return h*60+m
}
// The gold band represents local civil time, independent of daylight.
function convenient(city,ms){
 const t=wallMinute(city,ms)
 return t>=9*60&&t<21*60
}
function setupClocks(){
 for(const holder of $$('.pair,.phoneList')){
  holder.replaceChildren()
  for(const city of pair){
   const phone=holder.matches('.phoneList')
   const item=document.createElement(phone?'div':'button')
   item.innerHTML='<span></span><time></time><small></small>'
   item.firstElementChild.textContent=city[0]
   if(!phone){
    const world=holder.matches('.heroPair')?main:demo
    item.title='Показать на глобусе — '+city[0]
    item.onclick=()=>fly(world,centerOn(world,city))
   }
   holder.append(item)
  }
 }
 $('.giftPair').textContent=pair.map(c=>c[0]).join('   ✦   ')
 $('.giftPair').hidden=!custom

}
function updateClocks(){
 for(const holder of $$('.pair,.phoneList')){
  const ms=holder.matches('.plannerPair')?demo.ms:main.ms
  pair.forEach((city,i)=>{
   const entry=holder.children[i]
   const t=clock(city,ms)
   entry.querySelector('time').textContent=t
   entry.querySelector('small').textContent=localDate(city,ms)
   entry.dataset.light=solarHeight(city,sunAt(ms))>0?'day':'night'
  })
 }
}
let live=true,dayStart,intervals=[],refDate,tomorrow=false
// Find the real local midnight boundaries, including short and long days at DST changes.
function calculateDay(now){
 const city=pair[0],date=dayIn(city,now)
 const m=Math.floor(now/minute)
 function boundary(end){
  let lo=end?m:m-1800,hi=end?m+1800:m
  while(lo+1<hi){
   const mid=Math.floor((lo+hi)/2)
   if((dayIn(city,mid*minute)===date)===end)lo=mid
   else hi=mid
  }
  return hi
 }
 const start=boundary(false),length=boundary(true)-start
 const dayStart=start*minute,intervals=[]
 let active=false
 const marks=[]
 for(let n=0;n<length;n++){
  const ms=dayStart+n*minute
  const a=wallMinute(city,ms)
  if(a%360===0)marks.push([n,clock(city,ms)])
  const ok=pair.every(c=>convenient(c,ms))
  if(ok&&!active)intervals.push([n,n+1])
  if(ok)intervals.at(-1)[1]=n+1
  active=ok
 }
 return {dayStart,intervals,marks,length}
}
let todayPlan,tomorrowPlan
function makeDay(){
 const now=Date.now()
 refDate=dayIn(pair[0],now)
 todayPlan=calculateDay(now)
 tomorrowPlan=calculateDay(todayPlan.dayStart+(todayPlan.length+1)*minute)
 renderBands($('.phoneBand'),todayPlan)
 const span=todayPlan.intervals[0]
 const example=$('#phoneExample')
 example.replaceChildren()
 if(!span)example.textContent='Сегодня общих часов нет'
 else for(const city of pair){
  const row=document.createElement('span')
  row.textContent=city[0]+' · '+period(todayPlan,span,city)
  example.append(row)
 }
 showDay(false)
}
function period(plan,[start,end],city=pair[0]){
 const label=n=>n>=plan.length&&city===pair[0]?'24:00':clock(city,plan.dayStart+n*minute)
 return label(start)+'–'+label(end)
}
function renderBands(scale,{intervals,length}){
 scale.querySelectorAll('i').forEach(el=>el.remove())
 for(const [from,to] of intervals){
  const bar=document.createElement('i')
  bar.style.left=100*from/length+'%'
  bar.style.width=100*(to-from)/length+'%'
  scale.append(bar)
 }
}
function showDay(nextDay){
 tomorrow=nextDay
 const plan=tomorrow?tomorrowPlan:todayPlan
 dayStart=plan.dayStart
 intervals=plan.intervals
 const {marks,length}=plan
 hours.max=length-1
 $('#scaleTitle').textContent=pair[0][0]+(tomorrow?' · завтра':' · сегодня')
 renderBands($('.scale'),plan)
 $('#marks').replaceChildren()
 for(const [n,t] of [...marks,[length,'24:00']]){
  const label=document.createElement('span')
  label.textContent=t.slice(0,2)
  label.style.left=(n/length*100)+'%'
  $('#marks').append(label)
 }
 live=!tomorrow
 if(tomorrow)hours.value=0
 simulation()
}
function nextCall(){
 const earliest=Math.ceil((Date.now()-todayPlan.dayStart)/minute)
 for(const plan of [todayPlan,tomorrowPlan]){
  for(const span of plan.intervals){
   const start=plan===todayPlan?Math.max(earliest,span[0]):span[0]
   if(start>=span[1])continue
   const quarter=Math.ceil(start/15)*15
   return {tomorrow:plan===tomorrowPlan,span,at:quarter<span[1]?quarter:start}
  }
 }
}
$('#slot').onclick=()=>{
 const next=nextCall()
 if(!next)return
 showDay(next.tomorrow)
 live=false
 hours.value=next.at
 simulation()
}
$('#howCall').onclick=()=>$('#slot').click()
function simulation(){
 demo.ms=live?Date.now():dayStart+hours.valueAsNumber*minute
 if(live)hours.value=Math.floor((demo.ms-dayStart)/minute)
 const t=hours.valueAsNumber
 const common=intervals.find(([a,b])=>t>=a&&t<b)
 const output=$('output')
 const currentPlan=tomorrow?tomorrowPlan:todayPlan
 const span=common||intervals.find(([,b])=>b>t)||intervals[0]
 const next=nextCall()
 const tomorrowHint=live&&next?.tomorrow
 output.textContent=tomorrowHint?'Ближайшее время завтра · '+period(tomorrowPlan,next.span)
   :span?(common?'Время для звонка':'Общие часы')+' · '+period(currentPlan,span)
   :'Нет общих часов с 09:00 до 21:00'
 output.classList.toggle('ok',!!common)
 $('#slot').disabled=!next
 $('#now').textContent=live?'● Сейчас':'Вернуть сейчас'
 $('#now').disabled=live
 hours.setAttribute('aria-valuetext',pair.map(c=>c[0]+' '+clock(c,demo.ms)).join(', '))
 updateClocks()
 paint(demo)
}
hours.oninput=()=>{live=false;simulation()}
$('#now').onclick=()=>showDay(false)
const finder=$('#finder'),fields=$$('.fields input'),list=$('.results')
const country=new Intl.DisplayNames(['ru'],{type:'region'})
const norm=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f.\s'-]/g,'')
let searchData,draft,editing=0
function validation(){
 const duplicate=draft[0]&&draft[0]===draft[1]
 $('#confirm').disabled=!!duplicate||!draft.every(Boolean)
 $('#findNote').textContent=duplicate?'Выберите два разных города.':draft.every(Boolean)?draft.map(city=>clock(city,Date.now())).join('    ·    '):'Выберите город из списка'
}
function search(){
 const q=draft[editing]?'':norm(fields[editing].value)
 list.replaceChildren()
 let hits=major.slice(0,14)
 if(q){
  searchData??=places.map(c=>[c,(c[0]+'|'+c[5]).split('|').map(norm)])
  const matches=searchData.filter(([,aliases])=>aliases.some(a=>a.startsWith(q)))
  hits=matches.sort((a,b)=>Number(b[1].includes(q))-Number(a[1].includes(q))).slice(0,60).map(row=>row[0])
 }
 if(!hits.length)list.textContent='Такого города нет в справочнике. Попробуйте другое написание или ближайший крупный город.'
 for(const city of hits){
  const item=document.createElement('button')
  item.innerHTML='<span><span></span><small></small></span><time></time>'
  item.querySelector('span span').textContent=city[0]
  const region=hits.some(c=>c!==city&&c[0]===city[0]&&c[4]===city[4])?' · '+city[6]:''
  item.querySelector('small').textContent=country.of(city[4])+region
  item.querySelector('time').textContent=clock(city,Date.now())
  item.onclick=()=>{
   draft[editing]=city
   fields[editing].value=city[0]
   if(!editing||!draft[0])fields[1-editing].focus()
   else{list.replaceChildren();$('#confirm').focus()}
   validation()
  }
  list.append(item)
 }
 list.scrollTop=0
}
fields.forEach((field,i)=>{
 field.onfocus=()=>{
  editing=i
  if(draft[i])field.select()
  search()
 }
 field.oninput=()=>{draft[i]=null;validation();search()}
 field.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();finder.close();return}
  if(e.key==='Enter'){
   e.preventDefault()
   if(!draft[i])list.querySelector('button')?.click()
   else if(i===0)fields[1].focus()
   else $('#confirm').click()
  }
 }
})
$('#swap').onclick=()=>{
 draft.reverse()
 const [a,b]=fields
 ;[a.value,b.value]=[b.value,a.value]
 validation()
 search()
}
let finderOrigin
function openFinder(){
 finderOrigin=document.activeElement
 draft=[...pair]
 fields.forEach((f,i)=>f.value=draft[i][0])
 validation()
 finder.showModal()
 fields[0].focus()
 fields[0].select()
 search()
}
for(const b of $$('.choose'))b.onclick=()=>openFinder()
$('#confirm').onclick=()=>{
 finder.close()
 const fromPhone=finderOrigin?.closest('#how')
 setPair([...draft],true)
 if(fromPhone)$('#time').scrollIntoView()
}
$('.restore').onclick=()=>setPair(defaults,false)
const menu=$('#menu')
function closeMenu(){
 menu.setAttribute('aria-expanded','false')
 $('#nav').classList.remove('open')
}
menu.onclick=()=>{
 const open=$('#nav').classList.toggle('open')
 menu.setAttribute('aria-expanded',String(open))
}
document.addEventListener('click',e=>{if(!menu.contains(e.target))closeMenu()})
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()})
const panels=[
 ['Тепло','металла','Свет скользит по шлифованной бронзе основания.'],
 ['Глубина','стекла','По краю дымчатого стекла проходит тонкая синяя линия.'],
 ['Тысячи','огней','На ночной стороне Земли загораются города.']
]
let slide=-1
const details=$('#details'),detailStage=$('.detailStage')
function gallery(index){
 if(slide===index)return
 slide=index
 $$('.photos img').forEach((img,i)=>img.classList.toggle('on',slide===i))
 $('#num').textContent='0'+(slide+1)
 $('#material').innerHTML=panels[slide][0]+' <em>'+panels[slide][1]+'</em>'
 $('#caption').textContent=panels[slide][2]
}
function scrollMaterials(){
 const delta=details.offsetHeight-detailStage.offsetHeight
 gallery(Math.round(clamp(-details.getBoundingClientRect().top/Math.max(1,delta))*2))
}
function advance(step){
 const index=(slide+step+3)%3
 const top=details.getBoundingClientRect().top+scrollY
 window.scrollTo({top:top+(details.offsetHeight-detailStage.offsetHeight)*index/2,behavior:'instant'})
 gallery(index)
}
$('#back').onclick=()=>advance(-1)
$('#next').onclick=()=>advance(1)
let touch
$('.photos').ontouchstart=e=>{touch=e.touches[0]}
$('.photos').ontouchend=e=>{
 const dx=touch.clientX-e.changedTouches[0].clientX
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(touch.clientY-e.changedTouches[0].clientY))advance(Math.sign(dx))
}
for(const dialog of $$('dialog')){
 dialog.querySelector('.close').onclick=()=>dialog.close()
 dialog.onclick=e=>{
  const b=dialog.getBoundingClientRect()
  if(e.target===dialog&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))dialog.close()
 }
}
$('#about').onclick=()=>$('#info').showModal()
// Offline demo. RUB per unit, CBR snapshot 12.12.2026, including the 100 KZT nominal.
const rubPerUnit={USD:82.7937,EUR:89.8726,RUB:1,KZT:17.7505/100,BYN:27.3780,GBP:107.0688,AED:22.5442,CNY:12.3578}
const currency=$('#currency')
const unitUSD=349
let quantity=1
try{
 const saved=localStorage.getItem('terra.currency')
 if(Object.hasOwn(rubPerUnit,saved))currency.value=saved
}catch{}
currency.onchange=()=>{
 try{localStorage.setItem('terra.currency',currency.value)}catch{}
 updateQty(quantity)
}
function updateQty(value){
 quantity=clamp(value,1,99)
 $('#qty').textContent=quantity
 const code=currency.value
 const usd=unitUSD*quantity
 const converted=usd*rubPerUnit.USD/rubPerUnit[code]
 const formatted=new Intl.NumberFormat('ru-RU',{style:'currency',currency:code,minimumFractionDigits:2,maximumFractionDigits:2})
 const dollarTotal='$'+usd.toLocaleString('ru-RU')
 $('#total').textContent=code==='USD'?dollarTotal:'≈ '+formatted.format(converted)
 $('#originalPrice').textContent=code==='USD'?'':dollarTotal
 $('#rateInfo').hidden=code==='USD'
 $('#minus').disabled=quantity===1
 $('#plus').disabled=quantity===99
}
for(const button of $$('.buy'))button.onclick=()=>{updateQty(1);$('#checkout').showModal()}
$('#minus').onclick=()=>updateQty(quantity-1)
$('#plus').onclick=()=>updateQty(quantity+1)
$('#finish').onclick=()=>$('#checkout').close()
small=portrait.matches
setPair(pair,custom,true)
for(const w of [main,demo]){
 interact(w)
 renderer(w.el).then(draw=>{w.draw=draw;paint(w);w.el.classList.add('ready')})
}
window.addEventListener('resize',layout)
window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollScene)},{passive:true})
document.fonts.ready.then(layout)
function tick(){
 main.ms=Date.now()
 paint(main)
 if(dayIn(pair[0],main.ms)!==refDate)makeDay()
 else if(live)simulation()
 else updateClocks()
}
setInterval(()=>{if(!document.hidden&&Math.floor(Date.now()/minute)!==Math.floor(main.ms/minute))tick()},1000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
