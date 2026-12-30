// Game coordinates are expressed in a 390-point viewport.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const phone = $('#phone'), rail = $('#rail'), cards = $('#cards')
const textInfo = [
 ['酷狗跳跳乐','下一朵云在哪边，就点哪边','dog'],
 ['星空接音符','左右拖动酷狗接音符，漏掉 3 个就结束','cyan'],
 ['果园消消乐','点相连的同种水果，看看 12 步能消多少','berry'],
 ['箭向三国','左右拖动，自动攻击，带领弓手闯关','arrow'],
 ['推落真相','长按发射，看看能推下多少金币','coin'],
 ['蛇蛇快跑·星火营地','点蛇头，让小蛇按顺序离开棋盘','snake'],
 ['转转小黄鸭','左右旋转木盒，帮小黄鸭回窝','duck'],
 ['梦幻农场','播种、浇水，收获大西瓜','farm'],
 ['赵云与阿斗','按顺序点字，护送阿斗','guard'],
 ['小小仙域','在金环重合时点按聚灵','spirit']
]
const art = {}, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
for (let id of 'dog cloud note pink cyan star berry orange blue spirit'.split(' ')) {
 const img = new Image(); img.fetchPriority='low'; img.src='assets/'+id+'.webp'; art[id]=img
}
const load=(k,f)=>{try{return JSON.parse(localStorage.getItem('kg_'+k))??f}catch{return f}}
const save=(k,v)=>{try{localStorage.setItem('kg_'+k,JSON.stringify(v))}catch{}}
const best=load('best',[0,0,0]), saved=load('saved',[]), recent=load('recent',[])
let H=845, W=390
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
const ease=t=>1-(1-t)**3
function rnd(n){return Math.floor(Math.random()*n)}
const fruit=['berry','orange','blue']
const initBoard=()=>[0,0,1,2,2,1, 2,0,1,1,2,2, 2,2,0,1,0,0, 1,0,0,2,0,1, 1,1,2,2,1,1, 0,0,1,2,2,0]
function reset(g) {
 if(g.id>=7){
  g.stageNo=0;g.feedback=''
  g.cells=Array(9).fill(0)
  if(g.id===8){
   for(let i=0;i<9;i++){
    const j=rnd(i+1);g.cells[i]=g.cells[j];g.cells[j]=i
   }
  }
 }
 Object.assign(g,{phase:'idle',paused:false,t:0,score:0,fx:[],steps:12,board:initBoard(),fall:[],drops:[],x:195,life:3,
   since:0,jump:0,side:[-1,1,-1,1,-1],time:1,reason:'',fresh:false,cool:0,miss:0})
}
const thumbPath=icon=>icon==='duck'?'assets/duck.png':icon==='snake'?'assets/snake.png':'assets/'+icon+'.webp'
const games=textInfo.map(([title,desc,icon],id)=>{
 const el=document.createElement('article');el.className='card';el.dataset.i=id
 el.innerHTML='<canvas aria-label="'+title+'"></canvas><div class="info"><b>'+title+'</b><p>'+desc+'</p></div>'
 cards.append(el)
 const ctx=el.firstChild.getContext('2d')
 if(id>=3&&id<=6){
  el.classList.add('imported',icon)
  el.firstChild.remove()
  el.insertAdjacentHTML('afterbegin','<div class="stage"><span class="loading">正在加载'+title+'</span></div>')
 }
 el.insertAdjacentHTML('beforeend','<button class="preview" data-do="immerse" aria-label="点击开玩，'+title+'"><span>点击开玩</span></button>')
 let g={id,title,desc,icon,el,ctx,external:id>=3&&id<=6}; reset(g)
 if(!g.external){
  g.demo={id,ctx,demoMode:true};reset(g.demo);begin(g.demo)
 }
 return g
})
function autoPlay(g,dt){
 if(g.phase==='end'||g.t>25){reset(g);begin(g)}
 if(!g.id&&!g.jump&&g.time<.88)hop(g)
 if(g.id===1){
  const dest=g.drops[0]?.x??195
  g.x+=clamp(dest-g.x,-dt*460,dt*460)
 }
 if(g.id===2&&g.steps>0&&!g.cool&&g.t>(12-g.steps)*1.04+.6){
  const choices=g.board.map((v,j,a)=>v===a[j+6]||(j%6<5&&v===a[j+1])?j:-1).filter(i=>i>=0)
  const i=choices[rnd(choices.length)],s=boardSize()/6
  if(i!=null)tapGame(g,195+(i%6-2.5)*s,H*.4+(Math.floor(i/6)-2.5)*s)
 }
 tick(g,dt)
}
function resizeGame(){
 const area=cards.getBoundingClientRect()
 if(!area.width)return
 H=area.height*W/area.width
 const ratio=Math.min(3,devicePixelRatio*area.width/W)
 games.forEach(({ctx,external})=>{
  if(external)return
  ctx.canvas.width=Math.round(ratio*W);ctx.canvas.height=Math.round(ratio*H)
  ctx.setTransform(ratio,0,0,ratio,0,0)
 })
}
function burst(g,x,y,color,n=12){
 for(let j=0;j<n;j++){
  const a=Math.random()*Math.PI*2,v=50+Math.random()*135
  g.fx.push({x,y,dx:v*Math.cos(a),dy:v*Math.sin(a)-38,color:j%2?'#fff':color,life:.52})
 }
}
function points(g,num,x,y,color='#ffeb50'){
 if(!g.demoMode)playEffect(g)
 g.score+=num; burst(g,x,y,color)
 g.fx.push({x,y:y-18,dx:0,dy:-115,color:'#fff',life:.68,txt:'+'+num})
 if(!g.demoMode&&g.score>(best[g.id]||0)){best[g.id]=g.score;save('best',best);g.fresh=true}
}
function finish(g,msg){g.reason=msg;g.phase='end';g.cool=.32}
function begin(g){
 g.phase='play';g.t=0
 registerGame(g)
 if(g.id===0) hop(g)
 if(g.id===1) g.drops=[{x:195,y:H*.31,kind:'note'}]
}
function registerGame(g){
 if(!g.demoMode){
  const p=recent.indexOf(g.id);if(p!==-1)recent.splice(p,1)
  recent.unshift(g.id);save('recent',recent)
 }
}
function hop(g){g.jump=.33;g.time=1}
function boardSize(){return Math.min(H*.464,330)}
function tapGame(g,x,y){
 if(g.phase==='end'){
  if(g.cool>0)return
  if(y>H*.493&&y<H*.59&&x>199){act('next');return}
  reset(g);begin(g);return
 }
 if(g.phase==='idle'){
  begin(g)
  if(g.id!==2)return
 }
 if(g.id>=7)return tapTrial(g,x,y)
 if(g.id===0){
  if(g.jump>0)return
  if((x<195?-1:1)===g.side[1])hop(g)
  else finish(g,'跳空啦')
 } else if(g.id===1)g.x=clamp(x,35,355)
 else{
  const s=boardSize()/6,c=Math.floor((x-195)/s+3),r=Math.floor((y-H*.4)/s+3)
  if(c<0||c>=6||r<0||r>=6||g.cool>0)return
  const i=r*6+c, group=new Set([i])
  group.forEach(j=>{
   for(let k of [j-6,j+6,j-1,j+1]){
    if(Math.abs(k-j)===1&&Math.floor(k/6)!==Math.floor(j/6))continue
    if(g.board[k]===g.board[i])group.add(k)
   }
  })
  if(group.size<2){g.miss=.28;g.bad=i;toast('点两个以上连在一起的同种水果');return}
  points(g,group.size,x,y,'#feea52')
  g.steps--;g.cool=.22
  for(let col=0;col<6;col++){
   let dest=30+col
   for(let j=30+col;j>=0;j-=6)if(!group.has(j)){
    g.board[dest]=g.board[j];g.fall[dest]=(dest-j)/6;dest-=6
   }
   const newRows=Math.floor(dest/6)+1
   for(;dest>=0;dest-=6){g.board[dest]=rnd(3);g.fall[dest]=newRows}
  }
  if(!g.board.some((v,j,a)=>v===a[j+6]||(j%6<5&&v===a[j+1])))g.board[1]=g.board[0]
 }
}
function tick(g,d){
 g.t+=d;g.cool=Math.max(0,g.cool-d);g.miss=Math.max(0,g.miss-d)
 g.fx=g.fx.filter(f=>(f.life-=d)>0)
 g.fx.forEach(f=>{f.x+=f.dx*d;f.y+=f.dy*d;if(!f.txt)f.dy+=265*d})
 if(g.phase!=='play')return
 if(!g.id){
  if(g.jump>0){
   g.jump=Math.max(0,g.jump-d)
   if(!g.jump){
    g.side.shift();const s=g.side
    s.push(s[2]===s[3]?-s[3]:Math.random()<.38?s[3]:-s[3])
    points(g,1,195+g.side[0]*85,H*.54)
   }
  }else if((g.time-=d/Math.max(1.15,3.8-.14*g.score))<=0)finish(g,'没赶上下一朵云')
 }else if(g.id===1){
  g.since+=d
  if(g.since>Math.max(.54,1.11-g.score*.022)){
   g.since=0
   g.drops.push({x:37+rnd(264),y:H*.155,kind:['note','pink','cyan'][rnd(3)]})
  }
  g.drops=g.drops.filter(o=>{
   o.y+=d*H*Math.min(.5,.236+.009*g.score)
   if(o.y>=H*.573&&Math.abs(g.x-o.x)<47){points(g,1,o.x,o.y,'#69fcff');return false}
   if(o.y>H*.656){
    if(--g.life<=0)finish(g,'漏掉了 3 个音符')
    g.miss=.28;return false
   }return true
  })
 }else if(!g.steps&&!g.cool)finish(g,'12 步用完了')
}
function render(g){
 const c=g.ctx,t=reduced&&g.phase==='idle'?0:g.t,id=g.id
 c.clearRect(0,0,390,H)
 function box(x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
 }
 function label(str,x,y,s=16,color='white',bold=650,shadow=true){
  c.save();c.textBaseline='middle';c.textAlign='center';c.font=bold+' '+s+'px "PingFang SC","Microsoft YaHei",system-ui,sans-serif'
  if(shadow){c.shadowColor='#08285280';c.shadowBlur=7;c.shadowOffsetY=2}
  c.fillStyle=color;c.fillText(str,x,y);c.restore()
 }
 function sprite(k,x,y,w,angle=0,h,flip=false,shade=false){
  const a=art[k];if(!a.naturalWidth)return
  h=h||w*a.naturalHeight/a.naturalWidth
  c.save();c.translate(x,y);c.rotate(angle);if(flip)c.scale(-1,1)
  if(shade){c.shadowColor='#09225f55';c.shadowOffsetY=6;c.shadowBlur=13}
  c.drawImage(a,-w/2,-h/2,w,h);c.restore()
 }
 function sparkle(x,y,r,color){
  c.fillStyle=color;c.beginPath();c.moveTo(x,y-r)
  for(const [a,b] of [[1,-1],[1,1],[-1,1],[-1,-1]])c.quadraticCurveTo(x+a*r*.13,y+b*r*.13,x+(a===b?0:a*r),y+(a!==b?0:b*r))
  c.fill()
 }
 if(id<2)for(let i=0;i<25;i++){
  const x=(i*137+35)%390,y=H*(.14+(i*17%53)/100)
  sparkle(x,y,Math.max(0,2+Math.sin(i+t*2)*2.25),'#ffffffc0')
 }
 const idle=g.phase==='idle', end=g.phase==='end'
 if(id>=7)renderTrial(g,c,box,label,sprite)
 else if(!id){  const p=g.jump?1-g.jump/.33:0, move=p*p*(3-2*p), s=g.side
  const height=i=>H*(.606-(i-move)*.139), X=i=>195+s[i]*85
  for(let i=4;i>=0;i--){
   const y=height(i),x=X(i),w=i===0?155-30*move:126+(i===1?move*29:0)-Math.max(0,i-1)*10
   c.save();c.globalAlpha=clamp((y/H-.089)*12,0,1)*(i===0?1-move:1)
   sprite('cloud',x,y,w,0,w*.365,false,true)
   if(i>0){
    const size=i===1?43:32
    if(i===1)c.globalAlpha*=1-move
    sprite(['note','note','pink','cyan','note'][(i+g.score)%5],x,y-w*.16-size*.5+Math.sin(t*3+i)*4,size,.1*Math.sin(t*3+i),undefined,false,true)
   }
   c.restore()
  }
  const x=X(0)+(X(1)-X(0))*move,y=H*.606
  if(idle){
   c.save();c.setLineDash([1,10]);c.lineCap='round';c.lineWidth=3.2;c.strokeStyle='#ffffffd9'
   c.beginPath();c.moveTo(x+35,y-72);c.quadraticCurveTo(187,y-H*.24,253,height(1)-41);c.stroke();c.restore()
  }
  sprite('dog',x,y-54-Math.sin(p*Math.PI)*H*.135+Math.sin(t*3)*4,101+Math.sin(p*Math.PI)*9,.045*Math.sin(t*2)-p*(1-p)*.55,undefined,s[1]<s[0]||s[1]===s[0]&&s[0]===1,true)
  if(!idle&&!end){
   box(134,H*.215,122,6,4,'#18265648');box(134,H*.215,122*clamp(g.time,0,1),6,4,g.time>.3?'#fff':'#ffb354')
   for(let side of [-1,1]){
    const x=195+side*85,hot=side===s[1]
    box(x-47,H*.668-16,94,32,16,hot?'#fffef1eb':'#10264e35')
    label(side<0?'←  左边':'右边  →',x,H*.668,14,hot?'#20507e':'#ffffffc0',600,false)
   }
  }
 }else if(id===1){
  const x=idle?195+96*Math.sin(t*1.6):g.x,base=idle?.595:.662
  for(let k=0;k<3;k++){
   c.save();c.translate(x,H*base);c.scale(1,.17);c.lineWidth=k===0?9:2;c.strokeStyle=['#ffd8ff','#9aeaff','#fff8'][k]
   c.shadowColor='#ea7eff';c.shadowBlur=14;c.beginPath();c.arc(0,0,45+k*11,0,7);c.stroke();c.restore()
  }
  sprite('dog',x,H*(base-.052)+4*Math.sin(t*4),85,0,undefined,x<195,true)
  const drops=idle?Array.from({length:7},(_,i)=>({x:[71,221,316,147,61,272,182][i],y:(.166+((i*.056+t*.065)%.392))*H,kind:['cyan','note','pink'][i%3]})):g.drops
  for(const o of drops){
   c.save();if(idle)c.globalAlpha=clamp(Math.min(o.y/H-.166,.558-o.y/H)*21,0,1);const grad=c.createLinearGradient(0,o.y-67,0,o.y);grad.addColorStop(0,'#fff0');grad.addColorStop(1,'#f8eafe5c')
   box(o.x-4,o.y-76,8,74,4,grad)
   sprite(o.kind,o.x,o.y,36,.17*Math.sin(t*3+o.x),undefined,false,true);c.restore()
  }
  if(!idle&&!end)label('♥ '.repeat(g.life)+'♡ '.repeat(3-g.life),195,H*.213,20,g.miss?'#f47c8c':'#ffc3d5')
 }else{
  const w=boardSize(),s=w/6,y=H*.40-w/2,x=195-w/2
  box(x-7,y-5,w+14,w+15,23,'#73421599')
  box(x-7,y-8,w+14,w+14,23,'#fff6c6')
  box(x-3,y-4,w+6,w+6,20,'#b87b4b')
  c.save();c.beginPath();c.roundRect(x-2,y-3,w+4,w+4,18);c.clip()
  g.board.forEach((v,j)=>{
   const col=j%6,r=Math.floor(j/6)
   box(x+s*col+1,y+s*r+1,s-2,s-2,10,'#ffe2a6')
  })
  g.board.forEach((v,j)=>{
   const col=j%6,r=Math.floor(j/6),fall=g.cool&&g.fall[j]?g.fall[j]*(g.cool/.22)**2:0
   sprite(fruit[v],x+s*(col+.5)+(g.miss&&j===g.bad?Math.sin(t*56)*4:0),y+s*(r+.5-fall),s*(v===0?.705:.81),.07*Math.sin(j+t*2))
  });c.restore()
  if(!idle&&!end){
   box(250,H*.137-15,91,30,15,'#25320c66');label('剩 '+g.steps+' 步',295,H*.137,15)
  }
 }
 if(id<7&&!idle&&!end)label(String(g.score),195,H*(id===2?.137:.151),Math.min(50,H*(id===2?.044:.058)))
 if(idle){
  const y=H*.69, h=Math.min(47,H*.062),w=172
  c.save();c.translate(195,y+Math.sin(t*3)*1.6)
  c.shadowColor='#53310055';c.shadowOffsetY=6;c.shadowBlur=14
  box(-w/2,-h/2+3,w,h,h/2,'#ee9e18')
  c.shadowColor='transparent';const fill=c.createLinearGradient(0,-h/2,0,h/2)
  fill.addColorStop(0,'#fff992');fill.addColorStop(1,'#ffcf32')
  box(-w/2,-h/2,w,h,h/2,fill);c.strokeStyle='#fff6be';c.lineWidth=1.5;c.stroke()
  c.beginPath();c.moveTo(-55,-8);c.lineTo(-42,0);c.lineTo(-55,8);c.closePath();c.fillStyle=c.strokeStyle='#633809';c.lineJoin='round';c.lineWidth=3;c.fill();c.stroke()
  label('点一下开玩',13,1,18,'#5d3608',750,false);c.restore()
 }
 g.fx.forEach(f=>{
  c.save();c.globalAlpha=clamp(f.life*3.8,0,1)
  if(f.txt)label(f.txt,f.x,f.y,26,f.color)
  else sparkle(f.x,f.y,5,f.color)
  c.restore()
 })
 if(end){
  box(0,0,W,H,0,'#07133465')
  const y=.42*H,h=.345*H
  box(49,y-h/2,292,h,27,'#fffffff5')
  sprite('star',195,y-h/2,71,-.15)
  label(g.reason,195,y-h*.294,16,'#4c5870',600,false)
  label(g.score+' 分',195,y-h*.073,39,'#101c39',800,false)
  label(g.fresh?'刷新了最高分！':'最高 '+(best[g.id]||0)+' 分',195,y+h*.109,14,'#4980db',600,false)
  for(let i=0;i<2;i++){
   box(68+132*i,y+h*.24,122,h*.179,24,i?'#e8efff':'#167dfc')
   label(i?(inMine?'返回收藏':inExplore?'返回探索':'下一个'):'再来一局',129+132*i,y+h*.33,16,i?'#1976ef':'white',650,false)
  }
 }
}

// Short playable trials reached from Explore and Favorites.
function trialSize(){return Math.min(100,H*.128)}
function trialCell(i){
 const step=trialSize()
 return [195+(i%3-1)*step,H*.49+(Math.floor(i/3)-1)*step]
}
function spiritRadius(t){return 87+35*Math.cos(t*2.8)}
function tapTrial(g,x,y){
 if(g.cool)return
 if(g.id===9){
  const gap=Math.abs(spiritRadius(g.t)-88)
  const hit=gap<11
  g.feedback=hit?'完美聚灵！':gap<21?'灵气汇聚':'再靠近金环一点'
  g.cool=.38
  points(g,hit?30:gap<21?15:5,195,H*.49,'#89eaff')
  if(++g.stageNo===12)finish(g,g.score>=240?'渡劫成功':'修炼完成')
  return
 }
 const i=g.cells.findIndex((_,j)=>{
  const [cx,cy]=trialCell(j)
  return Math.max(Math.abs(x-cx),Math.abs(y-cy))<trialSize()*.46
 })
 if(i<0)return
 const [cx,cy]=trialCell(i)
 if(g.id===7){
  if(g.cells[i]===3)return
  const level=++g.cells[i]
  points(g,[0,1,3,10][level],cx,cy,'#ffcc46')
  if(level===3&&++g.stageNo===9)finish(g,'西瓜大丰收！')
 }else{
  if(g.cells[i]!==g.stageNo){
   g.miss=.28;g.bad=i
   if(!--g.life)finish(g,'突围失败')
   return
  }
  points(g,10+g.stageNo*2,cx,cy,'#ffbb44')
  if(++g.stageNo===9)finish(g,'成功护送阿斗！')
 }
}
function renderTrial(g,c,box,label,sprite){
 const id=g.id,size=trialSize(),y=H*.49
 const words='赵云挥枪破阵救阿斗'
 const caption=id===7?'点空地播种，再点浇水，最后收瓜':id===8?'按上方顺序点字，护送阿斗突围':'蓝环与金环重合时，点屏幕聚灵'
 const ink=id===7?'#724321':'#5c2812'
 label(textInfo[id][0],195,H*.097,28)
 label(caption,195,H*.157,16)
 if(id===9){
  for(const [r,color] of [[88,'#ffde78'],[spiritRadius(g.t),'#93faff']]){
   c.save();c.beginPath();c.arc(195,y,r,0,Math.PI*2);c.strokeStyle=color;c.shadowBlur=16;c.shadowColor=color;c.lineWidth=5;c.stroke();c.restore()
  }
  c.save();c.beginPath();c.arc(195,y,45,0,Math.PI*2);c.clip()
  sprite('spirit',195,y,97);c.restore()
  label(g.cool?g.feedback:'聚灵  '+g.stageNo+' / 12',195,y+159,20,'#ffefb9')
 }else{
  if(id===8){
   for(let j=0;j<9;j++){
    const x=195+(j-4)*33
    if(j===g.stageNo)box(x-15,H*.239-18,30,36,7,'#ffbb3b')
    label(words[j],x,H*.239,21,j===g.stageNo?ink:j<g.stageNo?'#ffffff69':'#fff')
   }
  }else label('已收获  '+g.stageNo+' / 9',195,H*.238,21,'#fff9cb')
  box(195-size*1.5-5,y-size*1.5-5,size*3+10,size*3+14,22,id===7?'#734516':'#532619')
  g.cells.forEach((v,i)=>{
   const [cx,cy]=trialCell(i),w=size*.92
   const x=cx+(g.miss&&i===g.bad?4*Math.sin(g.t*68):0)
   const done=id===7?v===3:v<g.stageNo
   box(x-w/2,cy-w/2,w,w,13,done?'#af7843':id===7?'#ffe3a8':'#fff0c7')
   if(id===7){
    label(['＋','🌱','🍉','✓'][v],x,cy-w*.1,w*.38,done?'#ffe78d':ink,600,false)
    label(['播种','浇水','收瓜','已收获'][v],x,cy+w*.29,14,done?'#fff6de':ink,600,false)
   }else label(done?'✓':words[v],x,cy,w*.47,done?'#ffdead':ink,700,false)
  })
 }
 const footer=id===8?'   ·   剩余 '+g.life+' 次机会':''
 box(62,H*.825-23,266,46,23,'#08143366')
 label(g.score+' 分'+footer,195,H*.825,19)
}
