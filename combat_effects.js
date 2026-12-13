'use strict';
// Only typed, recorded effects; no inference from free text or physical positions.
function wardDenied(u,s){return !!(u?.models&&!u.reserve&&s&&!s.done&&!s.awaitFirst&&u.wardDeniedTurn===`${s.round}:${s.actor}`);}
function orderedCohorts(u,s,confirmed){return confirmed===true&&u?.models&&!u.reserve&&s&&!s.done&&!s.awaitFirst&&[3,5].includes(s.phase)&&u.roster==='6efb2297c1e97d01092511a00563e4430b1ea0ae1ed7a106f922135a92991d5d:1'&&u.profile?.name==='Saurus Warriors'?1:0;}
// Shared typed modifier dispatch for existing recorded abilities.
function typedCombatModifier(m,phase){
 const spec={allHit:['hit',[3,5]],combatHit:['hit',[5]],combatWound:['wound',[5]],save:['save',[3,5]]}[m?.kind];
 return spec&&spec[1].includes(phase)&&Number.isInteger(m.value)&&Math.abs(m.value)<=10?{stat:spec[0],value:m.value}:null;
}
function combatEffectHints(rows,u,s){
 const status=typeof module!=='undefined'?require('./effect_tracker').effectStatus:effectStatus;
 const out={hit:0,wound:0,save:0,ward:0,crit:[],notes:[],ethereal:false};
 if(!u?.models||u.reserve||!u.unitId||!s||s.done||s.awaitFirst||![3,5].includes(s.phase))return out;
 const base=Number(u.profile?.ward);if(Number.isInteger(base)&&base>=2&&base<=6){out.ward=base;out.notes.push("登録加護（公式確認） "+base+"+");}
 out.ethereal=u.roster==="ffde34191ec7b50a4bcf98e2e2372205c9b48a1c433eb3fc05d234df81f9c3ef:1";if(out.ethereal)out.notes.push("ETHEREAL：セーブのマイナス修正を無視");
 const seen=new Set();
 for(const e of rows||[]){const t=e.targetUnit;if(!t||t.unitId!==u.unitId||t.owner!==u.owner||t.roster!==u.roster||status(e,s)!=='active')continue;
 const key=JSON.stringify([e.owner,e.name,e.reminderKey,e.round,e.actor,e.phase,e.modifier]);if(seen.has(key))continue;seen.add(key);
 const m=e.modifier||{};let applied=true;
 const typed=typedCombatModifier(m,s.phase);
 if(typed&&(m.kind!=='save'||e.nhAbility==='DISCORPORATE'))out[typed.stat]+=typed.value;
 else if(m.kind==='critAll'||m.kind==='critMelee'&&s.phase===5)out.crit.push('double');
 else if(e.seraphonBuff&&e.success&&e.name==='SCALED AEGIS')out.ward=out.ward?Math.min(out.ward,6):6;
 else if(e.seraphonBuff&&e.success&&e.name==='FOLLOWERS OF HUANCHI'&&s.phase===3)out.crit.push('auto');
 else if(e.vigilantOrder&&e.name==='SHIELD OF AZYR')out.ward=out.ward?Math.min(out.ward,5):5;
 else applied=false;
 if(applied)out.notes.push(e.name);
 }
 if(wardDenied(u,s)){out.ward=0;out.notes.push('SAVAGE MAULING：加護禁止');}out.crit=[...new Set(out.crit)];return out;
}
function recordedRendBonus(rows,u,s,i,weapon){
 if(!u?.models||u.reserve||s?.phase!==5||s.done||s.awaitFirst||!weapon||/companion|随伴/i.test(String(weapon.traits||""))||u.roster!=="3f9b6818767a57a08c08d010ad72c5f10e984fdbac7de041cdf448a976ae0445:1"||u.profile?.name!=="Mortek Guard")return 0;
 const status=typeof module!=="undefined"?require("./effect_tracker").effectStatus:effectStatus;return (rows||[]).some(e=>e.ossiEnhancement==="EMPOWER NADIRITE WEAPONS"&&e.owner===u.owner&&e.targetIndex===i&&status(e,s)==="active")?1:0;
}
function effectiveSaveInputs(hints,saveMod,rend){return hints.ethereal?{saveMod:Math.max(0,saveMod),rend:0}:{saveMod,rend};}
function commandCombatHints(rows,u,s,i){
 const out={wardBonus:0,crit:[]};if(!u?.models||u.reserve||u.roster!=='3f9b6818767a57a08c08d010ad72c5f10e984fdbac7de041cdf448a976ae0445:1'||!s||s.done||s.awaitFirst||s.phase!==5)return out;
 const matches=(rows||[]).filter(r=>r.round===s.round&&r.active===(s.actor==='A'?'self':'enemy')&&r.owner===(u.owner==='A'?'self':'enemy')&&r.phase==='combat'&&r.unit===String(i));
 if(matches.some(r=>r.name==='IMPENETRABLE RANKS'))out.wardBonus=1;
 if(u.profile?.name==='Mortek Guard'&&matches.some(r=>r.name==='NADIRITE ASSAULT'))out.crit.push('double');return out;
}
function wardThreshold(base,bonus){if(!Number.isInteger(base)||base<0||base===1||base>6||!Number.isInteger(bonus)||bonus< -10||bonus>10)throw Error('加護値・補正を確認');return base===0?0:Math.max(2,Math.min(7,base-bonus));}
if(typeof module!=='undefined')module.exports={typedCombatModifier,wardDenied,orderedCohorts,recordedRendBonus,combatEffectHints,effectiveSaveInputs,commandCombatHints,wardThreshold};
