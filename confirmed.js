'use strict';
const Confirmed29=(()=>{
 const node=typeof module!=='undefined';
 const E=node?require('./effect_tracker.js'):{recordTypedActivation,effectStatus};
 const tier=node?require('./fight_order.js').fightTier:fightTier;
 const live=u=>u&&u.models>0&&!u.reserve;
 function resolve(r,s,rows,a,b,ok,d,ask){
  if(!live(a)||!live(b)||a.roster!==r.roster||r.unit&&(a.profile?.name||a.name)!==r.unit||r.target==='self'&&a.unitId!==b.unitId)throw Error('使用者・対象不正');
  const number=(label,min,max,integer=true)=>{let n=ask(label);if(n==null||String(n).trim()===''||!Number.isFinite(+n)||+n<min||+n>max||integer&&!Number.isInteger(+n))throw Error('入力取消または範囲外');return +n};
  if(!Array.isArray(d)||d.length!==r.dice||d.some(x=>!Number.isInteger(x)||x<1||x>6))throw Error('D6不正');
  const total=d.reduce((x,y)=>x+y,0);
  const passive=r.limit==='passive';
  if(!passive&&rows.some(x=>x.owner===a.owner&&x.name===r.name&&(r.limit==='battle'||x.round===s.round&&x.actor===s.actor&&x.phase===s.phase)))throw Error('使用済み');
  const out=E.recordTypedActivation(rows,s,{id:r.name,phase:r.timing,turn:r.user,side:r.target==='enemy'?'enemy':'friendly',count:1,limitScope:'army',limitPeriod:passive?'phase':r.limit,expiry:r.expiry,min:r.minimum},a,[b],r.dice?Math.min(6,total):1,ok);
  const e=out.at(-1),k=r.effect.kind,v=r.effect.value;
  e.roll=total;e.batch29=r.id;e.subject=b.name;e.sourceId=a.unitId;
  const D3=()=>number('D3（1～3）',1,3);
  let msg='失敗（使用済み）';
  if(!e.success){if(k==='damageSet')msg='失敗・自身に致命的ダメージ '+D3()}
  else{
   e.targetUnit=e.typedTargets[0];
   switch(k){
    case 'save':case 'allHit':case 'control':
     e.modifier={kind:k,value:k==='control'?total:v};
     msg=k==='save'?'セーブ +1':k==='allHit'?'ヒット −1':'確保力 +'+total;break;
    case 'engagedControl':e.modifier={kind:k,value:s.round};msg='交戦中の敵の確保スコア −'+s.round;break;
    case 'retreat':msg='強制退却'+(number('退却解決後に交戦中なら1、非交戦なら0',0,1)?'・致命的ダメージ '+(D3()+D3()):'・追加損害なし');break;
    case 'chargeGate':msg=number('修正前の突撃出目',1,100)<5?'½mv以内で終了不可':'この制限なし';break;
    case 'place':if(number('配置先の最寄りの敵までの距離（mv）',0,999,false)<=6)throw Error('6mvより遠い位置を指定');msg='再配置距離適合';break;
    case 'controlScore':msg='確保スコア '+(number('補正前スコア',0,999)+v);break;
    case 'mortal':msg='致命的ダメージ '+D3();break;
    case 'damageSet':msg='マスケットのダメージ量 '+v;break;
    case 'repair':{const n=number('現在の未回復ダメージ',0,999);msg=n?'回復 '+Math.min(n,D3()):'復帰可能な合計体力 ≤ '+D3();break}
    case 'first':msg='先手付与 → '+['先手','通常','後手'][tier(true,!!number('後手効果あり1、なし0',0,1))];e.vigilantExtra=true;break;
    default:throw Error('未対応効果');
   }
  }
  if(['save','engagedControl'].includes(k))e.nhAbility=r.name;
  e.result=msg;return {rows:passive?rows:out,msg};
 }
 function render(list,s,armies,choices,units,rows,commit){
  if(s.done||s.awaitFirst)return;
  const box=document.createElement('details'),title=document.createElement('summary');
  title.textContent='能力判定 • 盤面・君命は手動確認／損害・移動は手動反映';box.append(title);
  const line=t=>{let p=document.createElement('p');p.textContent=t;box.append(p);return p};
  for(const e of rows)if(e.batch29&&E.effectStatus(e,s)==='active')line(e.owner+' '+e.name+' → '+e.subject+' '+e.result);
  for(const r of RULES29)for(const side of ['A','B']){
   if(armies[side]!==r.army||r.timing!==s.phase||r.user==='own'&&s.actor!==side)continue;
   if(['disc','dread','visage','quick'].includes(r.id)&&!choices[side]?.includes(r.name))continue;
   const btn=document.createElement('button');btn.textContent=side+' '+r.ja;btn.dataset.rule29=r.id;box.append(btn);
   btn.onclick=()=>{try{
    const pick=(label,us)=>{if(!us.length)throw Error('該当部隊なし');const n=prompt(label+'\n'+us.map((u,i)=>(i+1)+' '+u.name+' #'+u.unitId).join('\n'),'1');if(!us[+n-1])throw Error('対象未選択');return us[+n-1]};
    const a=pick('使用者（軍能力は味方代表）',units.filter(u=>live(u)&&u.owner===side&&(!r.unit||(u.profile?.name||u.name)===r.unit)));
    const b=r.target==='self'?a:pick('対象',units.filter(u=>live(u)&&(u.owner===side)===(r.target==='friendly')));
    if(!confirm(r.condition+'。既存欄との重複使用なし・条件成立を確認'))return;
    const z=resolve(r,s,rows,a,b,true,Array.from({length:r.dice},()=>Number(prompt('D6の出目'))),t=>prompt(t));
    if(z.rows!==rows)commit(z.rows);alert(z.msg);
   }catch(e){alert(e.message)}};
  }
  if(box.children.length>1)list.append(box);
 }
 return {resolve,render};
})();
if(typeof module!=='undefined')module.exports=Confirmed29;
