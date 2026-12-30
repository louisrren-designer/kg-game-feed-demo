// Explore is a separate, scrollable catalog. All balances are local demo data.
const explore=$('#explore'),exploreScroll=$('#exploreScroll')
const offers=[7,8,9,6,5,3,4,0,1,2], highlights=[0,1,2,3,4]
const milestones=[[1,100],[2,300],[6,500]]
const coinIcon='<i class="gold" aria-hidden="true">¥</i>'
const rewards=load('exploreRewards',{balance:318800,notify:true})
let inExplore=false,exploreOffset=0,featureIndex=2
let nextMidnight=0
function checkDay(){
 if(Date.now()<nextMidnight)return false
 const now=new Date()
 nextMidnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1).getTime()
 const day=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-')
 if(rewards.day===day)return false
 Object.assign(rewards,{day,seconds:{},played:[],earned:0})
 save('exploreRewards',rewards)
 return true
}
function rewardFor(id){return id===9?564:188}
function awardPlay(dt){
 checkDay()
 if(rewards.played.includes(idx))return
 const before=rewards.seconds[idx]||0
 rewards.seconds[idx]=before+dt
 if(rewards.seconds[idx]<15){
  if(Math.floor(before)!==Math.floor(rewards.seconds[idx]))save('exploreRewards',rewards)
  return
 }
 rewards.played.push(idx)
 const count=rewards.played.length
 const extra=(milestones.find(([n])=>n===count)?.[1]||0)+(count===6?100:0)
 const amount=rewardFor(idx)+extra
 rewards.balance+=amount;rewards.earned+=amount
 save('exploreRewards',rewards)
 if(rewards.notify)toast('试玩完成，+'+amount+' 金币'+(extra?'（含挑战奖励）':''))
}
function initExplore(){
 const intros={7:'是谁种出了超大变异西瓜',8:'排字布阵，护阿斗突围',9:'奇幻修仙之旅，一键修仙'}
 $('#picks').innerHTML=offers.map(i=>{
  const g=games[i]
  return '<li><button data-do="try'+i+'" aria-label="立即玩，'+g.title+'">'+
   '<span class="favArt icon'+i+'"><img alt="" src="'+thumbPath(g.icon)+'"></span>'+
   '<span class="pickText"><b>'+g.title+(i===7?'<em>人气飙升</em>':'')+'</b>'+
   '<small>'+(intros[i]||favDetail[i])+'</small><strong></strong></span><span class="tryNow">立即玩</span></button></li>'
 }).join('')
 $('#pages').innerHTML=highlights.map((i,n)=>'<button data-do="spot'+n+'" aria-label="查看'+(i===2?'彩色消除':games[i].title)+'"></button>').join('')
 const feature=$('#feature')
 let down,skip=false
 feature.onpointerdown=e=>{
  if(!e.isPrimary)return
  skip=false
  down={x:e.clientX,y:e.clientY}
  feature.setPointerCapture(e.pointerId)
 }
 feature.onpointercancel=()=>{down=null}
 feature.onpointerup=e=>{
  if(!down||!e.isPrimary)return
  const dx=e.clientX-down.x,dy=e.clientY-down.y
  down=null
  skip=Math.hypot(dx,dy)>9
  if(!expanded&&Math.abs(dx)>28&&Math.abs(dx)>Math.abs(dy))showFeature(featureIndex-Math.sign(dx))
 }
 feature.onclick=e=>{if(skip&&e.detail){e.stopPropagation();skip=false}}
}
function showFeature(index){
 featureIndex=(index+highlights.length)%highlights.length
 const id=highlights[featureIndex],g=games[id],original=id===2
 const art=$('#featureArt'),pages=$('#pages')
 $('#feature').dataset.do='try'+id
 $('#match').hidden=!original
 art.hidden=original
 if(!original){
  const bg=['assets/sky.webp','assets/space.webp',null,thumbPath(g.icon),thumbPath(g.icon)][id]
  art.style.setProperty('--bg','url("'+bg+'")')
  art.innerHTML='<img alt="" src="'+thumbPath(g.icon)+'"><b>'+g.title+'<small>'+favDetail[id]+'</small></b>'
 }
 $('#featureReward').textContent=rewards.played.includes(id)?'今日试玩奖励已领':original?'':'试玩15S，+188金币'
 pages.classList.toggle('original',original)
 Array.from(pages.children).forEach((b,n)=>b.setAttribute('aria-current',String(n===featureIndex)))
}
function renderExplore(){
 checkDay()
 $('#coins').textContent=rewards.balance
 $('#cash').textContent=(rewards.balance/10000).toFixed(2)
 $('#tasks').innerHTML=milestones.map(([goal,amount])=>{
  const done=rewards.played.length>=goal
  return '<button data-do="rules" class="'+(done?'done':'')+'">玩'+goal+'个游戏<b>'+(done?'已获得':('+'+amount+coinIcon))+'</b></button>'
 }).join('')
 $$('#picks strong').forEach((el,n)=>{
  const i=offers[n],seconds=Math.floor(rewards.seconds[i]||0)
  const tip=rewards.played.includes(i)?'今日试玩奖励已领':seconds?'再玩'+(15-seconds)+'秒，+'+rewardFor(i)+'金币':i===9?'今日首次试玩得3倍金币':'试玩15S，+188金币'
  el.innerHTML=coinIcon+tip
 })
 showFeature(featureIndex)
 exploreScroll.scrollTop=exploreOffset
}
function rewardSheet(tab){
 const title={rules:'每日游戏挑战',balance:'我的金币',cash:'可提现金',settings:'设置'}[tab]
 sheet.className='rewardSheet'
 let content=''
 if(tab==='settings'){
  content='<button class="row" data-do="notify" aria-pressed="'+rewards.notify+'">金币到账提醒<strong>'+(rewards.notify?'已开启':'已关闭')+'</strong></button>'
 }else if(tab==='rules'){
  content='<p>今天已试玩 '+rewards.played.length+' 款。每款累计玩满 15 秒，自动获得 188 金币。小小仙域奖励为 3 倍。</p><p>玩满 1、2、6 款不同的游戏，分别再得 100、300、500 金币。完成全部挑战另得 100 金币。</p><p>每天零点重置，自动演示和暂停时间不计入试玩。</p>'
 }else{
  content='<p>当前余额 '+rewards.balance+' 金币，约合 '+(rewards.balance/10000).toFixed(2)+' 元。</p><p>今日已获得 '+rewards.earned+' 金币，含试玩和挑战奖励。</p>'
 }
 sheet.innerHTML='<h2>'+title+'</h2>'+content+'<p>数据只保存在这台设备上。金币和金额仅供演示，不支持真实提现。</p>'
}
function exploreAction(a){
 if(['settings','rules','balance','cash'].includes(a)){showSheet(a);return true}
 if(a==='notify'){
  rewards.notify=!rewards.notify;save('exploreRewards',rewards);showSheet('settings');return true
 }
 if(a.startsWith('spot')){showFeature(+a.slice(4));return true}
 if(a.startsWith('try')){
  exploreOffset=exploreScroll.scrollTop
  idx=+a.slice(3);layout();setImmersive(true);return true
 }
 return false
}
