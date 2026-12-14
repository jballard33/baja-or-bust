import { origin } from './geography.js'
import { stops, clamp, random, angle } from './route.js'
import {newTrip} from './trip.js'

// One save contains the current trip and the driver's permanent logbook.
// Practice outings and daily sprints never replace it.
export function profile(){
  return {xp:0,credits:0,gear:[],trips:0,places:[],dishes:[],bestRide:0,bestDish:0,bestCamp:0,bestTrip:0,bestCrawl:0,trails:0,nights:0,turns:0,meals:0,jobs:0,cowsDodged:0,cowsHit:0,paint:0,rig:'sprinter',ownedRigs:['sprinter'],streak:0,lastDay:''}
}
export function expedition(previous,practice=false){
  const p=newTrip()
  p.routeStart=origin
  p.s=origin
  p.heading=angle(origin)
  p.stamps=[]
  p.chain=0
  p.longestChain=0
  p.career=structuredClone(previous?.career || profile())
  p.manual=previous?.manual||false
  p.missions=[]
  p.surfTurns=0
  p.bumps=0
  p.outing=p.career.trips+1
  if(practice){
    Object.assign(p,{s:stops[0].s,atStop:true,practice:true,clock:1030,meals:5})
    p.heading=angle(p.s)
  }
  return p
}
export const gear=[
  {id:'pan',name:'Cast iron skillet',cost:2,description:'Holds heat longer between adjustments.'},
  {id:'board',name:'Performance twin fin',cost:3,description:'More speed and control on the wave face.'},
  {id:'tires',name:'All-terrain tires',cost:3,description:'More grip on gravel and 40% less tire wear.'},
  {id:'lock',name:'Locking cargo box',cost:4,description:'Protects your travel money at the lookout.'}
]
export const equipped=(p,key)=>p.career?.gear.includes(key)||false
export const level=p=>1+Math.floor(p.career.xp/400)
export function rankTitle(p){
  const lv=level(p)
  if(lv>=10)return 'Land’s End Legend'
  if(lv>=7)return 'Mex-1 Outlaw'
  if(lv>=5)return 'Scorpion Bay Local'
  if(lv>=3)return 'Baja Nomad'
  if(lv>=2)return 'Coastal Cruiser'
  return 'Border Rookie'
}
export function recordStreak(p,today){
  if(!p?.career||p.practice)return 0
  const c=p.career
  if(c.lastDay===today)return c.streak||1
  const prev=c.lastDay?new Date(c.lastDay+'T00:00:00Z'):null
  const now=new Date(today+'T00:00:00Z')
  const diff=prev?Math.round((now-prev)/86400000):0
  c.streak=diff===1?(c.streak||0)+1:1
  c.lastDay=today
  return c.streak
}
export const knowsShrimp=p=>p.practice||p.career.bestDish>=65
export function purchase(p,id){
  const item=gear.find(g=>g.id===id)
  if(!item||p.practice||p.date||equipped(p,id)||p.career.credits<item.cost)return false
  p.career.credits-=item.cost
  p.career.gear.push(id)
  return true
}
export function forecast(p,tomorrow=false){
  const early=tomorrow||p.clock<630
  const rng=random((p.outing*131+p.stop*19+p.day+(tomorrow?1:0))*719)
  return {
    spot:stops[p.stop].name,board:equipped(p,'board'),
    height:+clamp(1+(.33*p.stop)+rng()*.65+(early?.14:0),1,2.5).toFixed(1),
    wind:Math.floor((early?2:7)+rng()*(early?5:10)),
    period:Math.floor(9+rng()*6+(early?2:0)),
  }
}
export function goals(p){
  const tier=Math.min(3,p.outing-1)
  const turns=2+2*tier,quality=65+tier*8
  return [
    ['ride','Point break',`Link ${turns} turns in a single surf session.`,2],
    ['cook','Dinner for two',`Serve tacos with ${quality}% quality or better.`,2],
    ['night','Under the stars','Earn at least 80% comfort at camp.',2],
    ['dawn','Dawn patrol','Surf before 10:30 AM and finish a turn.',1],
    ['clean','Smooth operator',`Finish a leg of at least 900 m with ${tier?0:1} or fewer shoulder hits.`,1],
    ['crawl','Rock crawler',`Clear ${Math.min(10,7+tier)}/10 gates on the Misión Santa María 4×4 trail.`,2],
    ['nightowl','Mex-1 after dark','Drive at night and dodge a free-range cow.',2],
    ['passport','Border to beach','Earn five road stamps in one trip.',2],
    ['neighbors','Road friends',roadFriendsHint(p),1],
    ['complete','Land’s end','Drive to Cabo San Lucas.',2]
  ].map(([id,name,text,credits])=>({id,name,text,credits,done:p.missions.includes(id)}))
}
const neighbors = ['sedan', 'pickup', 'colectivo', 'vocho', 'cow']
function roadFriendsHint(p) {
  const friends=p.friends || []
  const left=neighbors.filter(k=>!friends.includes(k))
  return friends.length>=3 ? 'Three different replies on the road.' :
    `Tap the road or press B to honk. ${friends.length}/3 replies. Try a ${left.slice(0,-1).join(', ')} or ${left.at(-1)}.`
}
export function reward(p,kind,result={}){
  if(kind==='honk' && (!p.career || p.practice || p.date || !neighbors.includes(result.reply)))return ''
  const career=p.career
  const tier=Math.min(3,p.outing-1)
  const hit=[]
  let xp=0
  const before=level(p),knew=knowsShrimp(p)
  if(kind==='ride'){
    career.turns+=result.turns
    career.bestRide=Math.max(career.bestRide,result.score)
    p.surfTurns+=result.turns
    xp=Math.min(180,Math.ceil(result.score/8))
    if(result.turns>=2+tier*2)hit.push('ride')
    if(p.clock<630&&result.turns>0)hit.push('dawn')
  }else if(kind==='cook'){
    career.meals++
    career.bestDish=Math.max(career.bestDish,result.quality)
    if(result.title){
      career.dishes=career.dishes||[]
      if(!career.dishes.includes(result.title))career.dishes.push(result.title)
    }
    xp=result.quality
    if(result.quality>=65)p.dishAt=p.stop
    if(result.quality>=65+tier*8)hit.push('cook')
  }else if(kind==='night'){
    career.nights++
    xp=result.comfort
    career.bestCamp=Math.max(career.bestCamp,result.comfort)
    if(result.comfort>=80)hit.push('night')
  }else if(kind==='crawl'){
    career.trails=(career.trails||0)+1
    career.bestCrawl=Math.max(career.bestCrawl||0,result.score||0)
    xp=Math.min(200,Math.round((result.score||0)/5))
    if((result.hits||0)>=Math.min(10,7+tier))hit.push('crawl')
  }else if(kind==='cow-dodge'){
    xp=40
    hit.push('nightowl')
  }else if(kind==='stamp'){
    xp=30+10*Math.min(3,p.chain-1)
    if(p.stamps.length>=5)hit.push('passport')
  }else if(kind==='honk'){
    const friends=p.friends??=[]
    if(friends.includes(result.reply)||friends.length>=3)return ''
    friends.push(result.reply)
    xp=15
    if(friends.length===3)hit.push('neighbors')
  }else if(kind==='arrival'){
    if(!career.places.includes(p.stop))career.places.push(p.stop)
    xp=60
    if(p.stop>0 && p.bumps<=(tier?0:1))hit.push('clean')
    p.bumps=0
    if(p.finished){
      career.trips++
      career.bestTrip=Math.max(career.bestTrip,p.score)
      hit.push('complete')
    }
  }
  if(p.practice)return 'Free play · Your road trip is unchanged.'
  const notes=[]
  for(const g of goals(p)){
    if(g.done||!hit.includes(g.id))continue
    p.missions.push(g.id)
    career.credits+=g.credits
    notes.push(`${g.name} +${g.credits} gear credit${g.credits===1?'':'s'}`)
  }
  career.xp+=xp
  if(!knew&&knowsShrimp(p))notes.push('Shrimp tacos unlocked')
  if(level(p)>before)notes.push('Level '+level(p))
  return ['+'+xp+' XP',...notes].join(' · ')
}

export const finishes=[
  {level:1,name:'Desert sunrise',colors:['#f4e6cf','#fff3d8','#d3501b','#f87a1f','#ffb332']},
  {level:2,name:'Sea glass',colors:['#57b2ab','#8dd3ca','#15505e','#feedb1','#ffa23b']},
  {level:3,name:'Sierra sage',colors:['#8e9b74','#b0bf98','#343f31','#dd8d52','#ffdd97']},
  {level:5,name:'Midnight Pacific',colors:['#193554','#274963','#1597a7','#53ded2','#f7e7bd']},
  {level:8,name:'Guava',colors:['#b54639','#cc583b','#f88744','#ffcc63','#fffbdf']},
]
export function choosePaint(p,index){
  if(!finishes[index]||level(p)<finishes[index].level||p.practice||p.date)return false
  p.career.paint=index
  return true
}

export const rigCatalog=[
  {id:'sprinter',name:'Baja Sprinter 4×4',level:1,cost:0,gripBonus:0,crawlBonus:0,perk:'Balanced coastal cruiser & mobile surf camp.'},
  {id:'tacoma',name:'Sierra Tacoma Overland',level:2,cost:2,gripBonus:0.1,crawlBonus:0.08,perk:'Wedge rooftop tent & snorkel · +10% dirt grip.'},
  {id:'bronco',name:'’76 Baja Bronco 4×4',level:3,cost:4,gripBonus:0.16,crawlBonus:0.14,perk:'Vintage desert runner & KC lights · +16% off-road grip & crawl clearance.'},
]
export const activeRig=p=>rigCatalog.find(r=>r.id===(p?.career?.rig||'sprinter'))||rigCatalog[0]
export const ownsRig=(p,id)=>id==='sprinter'||(p?.career?.ownedRigs||['sprinter']).includes(id)
export function selectOrUnlockRig(p,id){
  const spec=rigCatalog.find(r=>r.id===id)
  if(!spec||p.practice||p.date)return false
  p.career.ownedRigs=p.career.ownedRigs||['sprinter']
  if(ownsRig(p,id)){
    p.career.rig=id
    return true
  }
  if(level(p)<spec.level&&p.career.credits<spec.cost)return false
  if(p.career.credits>=spec.cost&&level(p)<spec.level){
    p.career.credits-=spec.cost
  }else if(level(p)<spec.level){
    return false
  }
  p.career.ownedRigs.push(id)
  p.career.rig=id
  return true
}

// Local jobs put a different constraint on each southbound leg.
export function jobOffer(p){
  if(p.practice||p.date||!p.atStop||p.stop>=4)return
  const timeLimit=49-Math.min(p.outing-1,5)
  const offers=[
    {cargo:'Fish tacos',name:'Lunch for the dock crew',story:'Marisol needs a fresh tray at the marina. Finish a meal here with 65% quality or better before taking the job.',requiresDish:true,limit:timeLimit,pay:35},
    {cargo:'Ceramics',name:'The potter’s favor',story:'Tomás has a crate of hand-painted bowls for the surf camp. Keep all four wheels on the road.',limit:0,pay:40},
    {cargo:'Taco order',name:'Supper in Todos Santos',story:'A late shift at the gallery needs dinner. Serve tacos here with 65% quality or better to take the order.',requiresDish:true,limit:timeLimit+2,pay:42},
    {cargo:'Glass floats',name:'A piece of the Pacific',story:'Luz is sending a set of glass fishing floats to Cabo. Bring them in without a shoulder hit.',limit:0,pay:55}
  ]
  return offers[p.stop]
}
export function acceptJob(p){
  const job=jobOffer(p)
  if(!job||p.job||(job.requiresDish&&p.dishAt!==p.stop))return false
  p.job={...job,start:p.elapsed,destination:p.stop+1}
  return true
}
export const jobStatus=p=>p.job.limit?Math.max(0,Math.ceil(p.job.limit-(p.elapsed-p.job.start)))+'s left':p.bumps?'Cargo damaged':'No shoulder hits'
export function settleJob(p){
  const job=p.job
  if(!job||job.destination!==p.stop)return ''
  const ok=job.limit?p.elapsed-job.start<=job.limit:!p.bumps
  p.job=null
  if(!ok)return job.limit?'Delivery arrived late. No payout.':'Fragile cargo damaged. No payout.'
  p.career.jobs=(p.career.jobs||0)+1
  p.career.xp+=100
  p.score+=150
  p.cash+=job.pay
  return job.cargo+' delivered · +$'+job.pay+' · +100 XP'
}
