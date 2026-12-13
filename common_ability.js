'use strict';
// Pure evaluation of reviewed data using existing choice, unit and effect state.
const CommonAbility=(()=>{
 const data=typeof module!=='undefined'?require('./common_ability_data.js'):COMMON_ABILITY_DATA;
 const status=typeof module!=='undefined'?require('./effect_tracker.js').effectStatus:effectStatus;
 const live=u=>u&&u.models>0&&!u.reserve;
 const name=u=>u?.profile?.name||u?.name;
 const match=(r,u)=>live(u)&&u.roster===r.roster&&(!r.unit||name(u)===r.unit);
 const active=(e,s)=>status(e,s)==='active';
 const companion=w=>/companion|随伴|随行者/i.test(w?.traits||'');
 const known=new Set(['phases','ownTurn','maxDistance','visible','maxUses','expiry','dice','min','duration','minEnemy','outnumber','roundOnly']);
 function declare(r,s,rows,src,t,choices,distance,visible,dice){
  const c=r.conditions;
  if(!['cast','castSelected'].includes(r.trigger)||s.phase!==1||s.done||s.awaitFirst||s.actor!==src?.owner||!match(r,src)||!live(t)||!src.unitId||!t.unitId||t.roster!==src.roster||src.owner!==t.owner||r.trigger==='castSelected'&&!choices[src.owner]?.includes(r.name))throw Error('使用条件または対象不正');
  const uses=rows.filter(e=>e.castId===r.id&&e.owner===src.owner&&e.round===s.round&&e.actor===s.actor).length;
  if(!conditionEligible({...c,phases:[1],ownTurn:true},{phase:s.phase,owner:src.owner,actor:s.actor,distance,visible,uses})||!Array.isArray(dice)||dice.length!==c.dice||dice.some(v=>!Number.isInteger(v)||v<1||v>6))throw Error('距離・視認・使用済み・ダイスを確認');
  const success=dice.reduce((a,b)=>a+b,0)>=c.min;
  return [...rows,{name:r.name,owner:src.owner,round:s.round,actor:s.actor,first:s.first,phase:s.phase,scope:c.duration,castId:r.id,sourceId:src.unitId,targetId:t.unitId,castRoster:t.roster,distance,visible,dice,success}];
 }
 function panel(list,s,units,choices,rows,commit){
  if(s.phase!==1||s.done||s.awaitFirst)return;
  for(const r of data.filter(x=>['cast','castSelected'].includes(x.trigger))){
   const src=units.find(u=>u.owner===s.actor&&match(r,u));
   if(!src||r.trigger==='castSelected'&&!choices[src.owner]?.includes(r.name))continue;
   const e=rows.find(x=>x.castId===r.id&&x.owner===s.actor&&x.round===s.round&&x.actor===s.actor);
   const btn=document.createElement('button');btn.dataset.cast=r.id;
   btn.textContent=r.ja+(e?' #'+e.targetId+' '+(e.success?'成功':'失敗')+'・取消':' 判定 '+r.conditions.min+'+');
   btn.onclick=()=>{try{
    if(e){if(confirm('この判定と使用記録を取り消しますか？'))commit(rows.filter(x=>x!==e));return}
    const a=units.filter(u=>live(u)&&u.owner===s.actor&&u.roster===r.roster);
    const t=a[Number(prompt('対象番号（既存の手動記録と重複させないでください）\n'+a.map((u,i)=>(i+1)+' '+u.name+' #'+u.unitId).join('\n')))-1];if(!t)return;
    const d=prompt('対象全体までの最遠距離 mv（上限 '+r.conditions.maxDistance+'）');if(!d?.trim()||+d<0||+d>r.conditions.maxDistance||!Number.isFinite(+d))return;
    const v=r.conditions.visible?confirm('対象は視認状態ですか？'):true;if(!v)return;
    const raw=prompt(r.conditions.dice+'D6の出目を空白区切りで入力');if(!raw)return;
    commit(declare(r,s,rows,src,t,choices,+d,v,raw.trim().split(/\s+/).map(Number)));
   }catch(err){alert(err.message)}};
   list.append(btn);
  }
 }
function conditionEligible(rule,ctx){
 const {phase,actor,owner,distance,visible,uses,round,turn}=ctx;
 if(!rule||rule.expiry&&Object.keys(rule.expiry).some(k=>!['round','turn'].includes(k))||Object.keys(rule).some(k=>!known.has(k))||!Array.isArray(rule.phases)||!rule.phases.includes(phase))return false;
 if(rule.ownTurn===true&&actor!==owner)return false;
 if(rule.maxDistance!==undefined&&(!Number.isFinite(distance)||distance<0||distance>rule.maxDistance))return false;
 if(rule.visible===true&&visible!==true)return false;
 if(rule.maxUses!==undefined&&(!Number.isInteger(uses)||uses<0||uses>=rule.maxUses))return false;
 if(rule.expiry&&(!Number.isInteger(round)||!Number.isInteger(turn)||round!==rule.expiry.round||turn!==rule.expiry.turn))return false;
 return true;
}

 function evaluate(ctx,rules=data){
  const {u,units=[],choices={},rows=[],s,w,index,confirm=()=>false}=ctx;
  const out={ward:0,crit:[],save:0,hit:0,wound:0,incomingWound:0,incomingBoth:0,both:0,fixedRend:null,fixedDamage:null,fixedAttacks:null,attacks:0,rend:0,move:0,chargeDice:2,attackDice:0,applied:[]};
  if(!live(u)||!s||s.done||s.awaitFirst)return out;
  for(const r of rules){
   const kind=r.effect.kind;
   if(out.applied.includes(r.id))continue;
   if(r.conditions){
    const defense=['save','ward','incomingBoth','incomingWound'].includes(kind);
    if(ctx.role&&ctx.role!==(defense?'defense':'attack'))continue;
    if(r.conditions.roundOnly!==undefined&&s.round!==r.conditions.roundOnly)continue;
    if(r.conditions.minEnemy&&!(live(ctx.opponent)&&ctx.opponent.models>=r.conditions.minEnemy))continue;
    if(r.conditions.outnumber&&!(live(ctx.opponent)&&u.models>ctx.opponent.models))continue;
    if(ctx.opponent&&ctx.opponent.owner===u.owner)continue;
    if(!defense&&companion(w)&&!r.weapon)continue;
   }
   const phaseOK=kind==='move'?s.phase===2&&s.actor===u.owner:kind==='chargeDice'?s.phase===4&&s.actor===u.owner:[3,5].includes(s.phase);
   if(!phaseOK||r.weapon&&w?.name!==r.weapon)continue;
   if(['rend','companion'].includes(kind)&&(s.phase!==5||!w))continue;
   if(kind==='rend'&&companion(w))continue;
   const chosen=choices[u.owner]?.includes(r.name);
   let eligible=false;
   switch(r.trigger){
    case 'cast':case 'castSelected':
     eligible=u.roster===r.roster&&!!u.unitId&&rows.some(e=>e.castId===r.id&&e.owner===u.owner&&e.castRoster===u.roster&&e.targetId===u.unitId&&e.success===true&&e.scope===r.conditions.duration&&active(e,s));break;
    case 'selected':eligible=match(r,u)&&chosen;break;
    case 'passive':eligible=match(r,u);break;
    case 'crow':eligible=match(r,u)&&u.gryphCrow!==false;break;
    case 'damaged':eligible=match(r,u)&&u.damage>0;break;
    case 'opponentSelected':eligible=units.some(v=>v.owner!==u.owner&&match(r,v)&&choices[v.owner]?.includes(r.name));break;
    case 'ossiRecord':eligible=match(r,u)&&rows.some(e=>e.ossiEnhancement===r.name&&e.owner===u.owner&&e.targetIndex===index&&active(e,s));break;
    case 'snarlTarget':eligible=rows.some(e=>e.snarlEnhancement===r.name&&e.owner!==u.owner&&e.targetIndex===index&&e.targetName===u.name&&e.targetOwner===u.owner&&e.targetRoster===u.roster&&active(e,s));break;
    case 'snarlArmy':eligible=match(r,u)&&rows.some(e=>e.snarlEnhancement===r.name&&e.owner===u.owner&&active(e,s))&&units.some(v=>live(v)&&v.owner===u.owner&&v.roster===r.roster&&name(v)==='Snarlboss');break;
    case 'linkedCompanion':eligible=match(r,u)&&companion(w)&&rows.some(e=>e.owner===u.owner&&e.modifier?.kind==='companionMelee'&&e.targetUnit?.unitId===u.unitId&&e.targetUnit.owner===u.owner&&e.targetUnit.roster===u.roster&&e.name.startsWith(r.name)&&active(e,s));break;
   }
   if(r.conditions){
    const c={...r.conditions};
    if(['cast','castSelected'].includes(r.trigger)){delete c.maxUses;delete c.maxDistance;delete c.visible}
    if(!conditionEligible(c,{...ctx.conditionFacts?.[r.id],phase:s.phase,actor:s.actor,owner:u.owner}))continue;
   }
   if(!eligible||r.manual&&confirm(r.manual,r)!==true)continue;
   const v=r.effect.value;
   if(kind==='ward')out.ward=out.ward?Math.min(out.ward,v):v;
   else if(kind==='crit')out.crit.push(v);
   else if(kind==='companion'){out.attacks+=v;out.rend+=v;}
   else if(['chargeDice','attackDice'].includes(kind))out[kind]=v;
   else if(['fixedDamage','fixedAttacks','fixedRend'].includes(kind))out[kind]=v;
   else if(['hit','wound','incomingBoth','incomingWound','both','attacks','rend','move','save'].includes(kind))out[kind]+=v;
   else continue;
   out.applied.push(r.id);
  }
  return out;
 }
 return {evaluate,data,panel,declare,conditionEligible};
})();
if(typeof module!=='undefined')module.exports=CommonAbility;
if(typeof window!=='undefined'&&window.addEventListener&&typeof document!=='undefined')window.addEventListener('DOMContentLoaded',()=>{
 const ids=new Set(CommonAbility.data.filter(r=>r.conditions).map(r=>r.roster));
 for(const k of ['a','b']){
  const menu=document.getElementById(k),group=document.createElement('optgroup');group.label='追加編成（能力を部分検証中）';
  for(const r of ROSTERS)if(ids.has(r.id)&&![...menu.options].some(o=>o.value===r.id))group.append(new Option(r.name,r.id));
  if(group.children.length)menu.append(group);
 }
});
