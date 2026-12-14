import {clamp} from './route.js'
import {icon} from './hud.js'

export function newPitch(wind,stop,day,sheltered){
  return {
    phase:'level',time:0,wind:sheltered?Math.round(wind*.42):wind,
    pitch:(day%2?1:-1)*(sheltered?4:2),roll:(stop%2?1:-1)*(sheltered?3:1),
    heat:0,fuel:0,boil:0,steady:0,wood:5,night:0,dusk:0,
    level:0,accuracy:0,elapsed:0,lighting:false,delay:0,hide:false,
  }
}
// Heat comes from the remaining wood. Gusts drain it. A short fan adds air without using wood.
export function fireStep(q,dt,fan,add){
  if(add&&q.wood>0&&q.delay<=0){
    q.fuel+=.84
    q.heat+=.035
    q.wood--
    q.delay=.58
  }
  q.time+=dt
  q.delay=Math.max(0,q.delay-dt)
  const gust=clamp(.5+.38*Math.sin(q.time*1.7)+.18*Math.sin(q.time*.57))
  q.gust=gust
  const burn=Math.min(q.fuel,(fan?.24:.145)*dt)
  q.fuel-=burn
  q.heat=clamp(q.heat+burn*(fan?1.12:.67)-dt*(.04+.054*q.heat+q.wind*.004*gust),0,1)
  q.night=clamp(q.time/8)
  if(q.heat>=.45&&q.heat<=.8)q.steady+=dt
  q.boil+=dt*(q.heat<.45?0:q.heat<=.8?1:.48)
  return q.boil>=9||q.time>=26||(q.wood===0&&q.fuel<=0&&q.heat<.45)
}
export const comfort=q=>Math.round(clamp(q.level+Math.min(50,q.steady/9*50),0,100))
const arrows=(directions)=>directions.map(d=>`<button data-drive="${d}" aria-label="${d}">${icon(d)}</button>`).join('')
export function campingSession({root,wind,day,stop,sheltered,cue,done}){
  const q=newPitch(wind,stop,day,sheltered)
  const by=id=>root.querySelector('#'+id)
  let lastKey='',repeat=0,wasDown=false
  function ui(title,hint,content,controls){
    root.innerHTML=`<div class="field-title"><div class="tag">${icon('tent')} ${sheltered?'Sheltered hollow':'Ocean bluff'} · ${q.wind} kt</div><h1>${title}</h1></div>
    <div class="camp-info">${content}</div>
    <div class="field-bottom"><div class="field-hint">${hint}</div><div class="field-controls">${controls}</div></div>`
  }
  ui('Level the van','Move the bubble to the center with the arrows. Add a block under the low side.',
    '<div class="level-bubble"><i id="bubble"></i></div><div id="offset"></div>',
    arrows(['left','right','up','down'])+'<button class="wide-key" data-drive="brake">Set blocks <kbd>Space</kbd></button>')
  function fire(){
    q.phase='fire';q.time=0;q.heat=.29;q.fuel=.85;q.dusk=1
    ui('Tend the fire','Keep the kettle in the green for 9 seconds. Feed wood as it burns down. Hold ↑ to fan, release to cool.',
      `<div class="heat-row"><span id="temp"></span><span id="logs"></span></div>
      <div class="flame-track"><i id="heat-pointer"></i></div>
      <div class="heat-row"><span>Coals</span><span>Steady burn</span><span>Too hot</span></div>
      <div class="heat-row fire-fuel"><span>Wood left on fire</span><progress id="wood-meter" max="1.45"></progress></div>
      <div class="heat-row"><span id="brew-label"></span><progress id="brew" max="9"></progress></div>`,
      '<button class="wide-key" data-drive="up">Fan <kbd>↑</kbd></button><button class="wide-key" id="add-log" data-drive="brake">Add wood <kbd>Space</kbd></button>')
  }
  function settle(){
    q.phase='sleep';q.time=0;q.night=1;q.heat=.36
    cue('success')
    ui('Lights out','Choose your alarm. Early mornings bring lighter wind. Sleeping in restores more energy.',
      `<b class="sleep-score">${comfort(q)}%</b> comfort<br>Van level +${q.level} · Fire +${Math.min(50,Math.round(q.steady/9*50))}<div class="heat-row fire-fuel">${q.boil>=9?'Hot tea before bed':'The kettle went cold'}</div>`,
      '<button class="wide-key" data-drive="left">Dawn patrol <kbd>←</kbd></button><button class="wide-key" data-drive="right">Sleep in <kbd>→</kbd></button>')
  }
  function step(dt,input){
    const pressed=input.brake&&!wasDown
    wasDown=!!input.brake
    q.elapsed+=dt
    if(q.phase==='level'){
      q.dusk=clamp(q.elapsed*.17,0,.78)
      const key=['left','right','forward','back'].find(k=>input[k])
      repeat-=dt
      if(key&&(lastKey!==key||repeat<=0)){
        if(key==='left'||key==='right')q.roll=clamp(q.roll+(key==='left'?-1:1),-5,5)
        else q.pitch=clamp(q.pitch+(key==='forward'?-1:1),-5,5)
        repeat=key===lastKey?.18:.39
        cue(q.roll===0&&q.pitch===0?'pickup':'click')
      }
      lastKey=key
      by('bubble').style.transform=`translate(${q.roll*9}px,${q.pitch*9}px)`
      const error=Math.abs(q.pitch)+Math.abs(q.roll)
      by('offset').textContent=error?`${Math.abs(q.roll)}° side · ${Math.abs(q.pitch)}° end`:'Perfectly level'
      by('bubble').classList.toggle('centered',!error)
      if(pressed){
        q.level=Math.max(0,50-error*10)
        cue(error?'bump':'pickup')
        fire()
      }
    }else if(q.phase==='fire'){
      const wood=q.wood
      const finished=fireStep(q,dt,input.forward,pressed)
      if(q.wood<wood)cue('bump')
      by('logs').textContent=q.wood+' logs'
      by('temp').textContent=q.heat>.8?'Release the fan':q.heat<.45?'Bring up the heat':'Steady heat'
      by('heat-pointer').style.left=q.heat*100+'%'
      by('wood-meter').value=q.fuel
      by('brew').value=q.boil
      by('brew-label').textContent='Kettle '+Math.min(100,Math.round(q.boil/9*100))+'%'
      by('add-log').disabled=q.wood===0
      if(finished)settle()
    }else if(q.phase==='sleep'){
      if(input.left||input.right||pressed){
        q.early=!input.right
        q.phase='dawn';q.time=0;root.innerHTML='<div class="dawn-title">Buen día</div>'
      }
    }else if(q.phase==='dawn'){
      q.time+=dt
      q.heat=0
      q.night=clamp(1.4-q.time*.92)
      q.dusk=clamp(2-q.time*.79)
      if(q.time>=2.5)done({comfort:comfort(q),early:q.early,boiled:q.boil>=9})
    }
  }
  return {step,scene:q}
}
