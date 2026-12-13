'use strict';
const SAVE_KEY='spearhead-navi-v45';
function encode(v){return JSON.stringify({version:2,data:v});}
function decode(raw){const x=JSON.parse(raw);if(![1,2].includes(x?.version)||!x.data)throw Error('保存形式が不明');const {setup,phase,tracker}=x.data;if(!setup||!phase?.s||!tracker||!['A','B'].includes(phase.s.actor)||!Number.isInteger(phase.s.round)||phase.s.round<1||phase.s.round>4||!Number.isInteger(phase.s.phase)||phase.s.phase<0||phase.s.phase>6||!Array.isArray(phase.history)||!Array.isArray(tracker.units)||!Array.isArray(tracker.history)||!Array.isArray(tracker.scored)||!tracker.cards||!tracker.points||!['A','B'].every(k=>Number.isSafeInteger(tracker.points[k])&&tracker.points[k]>=0)||!['A','B'].every(k=>Array.isArray(tracker.cards[k]))|| (phase.s.first!==undefined&&!['A','B'].includes(phase.s.first))|| (phase.s.done===true&&(phase.s.round!==4||phase.s.phase!==6||phase.s.awaitFirst===true))|| (phase.s.awaitFirst===true&&(phase.s.round===4||phase.s.phase!==6)))throw Error('保存内容が不正');return x.data;}
if(typeof module!=='undefined')module.exports={encode,decode};
if(typeof document!=='undefined'){
const e=id=>document.getElementById(id),keys=['mode','pack','a','b','first'];let busy=false,active=false;
function snapshot(){return {phase:phaseStore.get(),tracker:trackerStore.get(),packState:window.packStore?.get()};}
function restore(v){phaseStore.set(v.phase);trackerStore.set(v.tracker);window.packStore?.set(v.packState);}const status=t=>e('saveStatus').textContent=t;
function available(){try{e('resume').disabled=!localStorage.getItem(SAVE_KEY);}catch(err){status('保存領域を利用できません');e('resume').disabled=true;}}
window.saveMatch=()=>{if(busy||!active)return;try{const match=snapshot();if(!match.phase)return;window.matchJournal?.observe(match);localStorage.setItem(SAVE_KEY,encode({setup:Object.fromEntries(keys.map(k=>[k,e(k).value])),...match,matchId:window.matchHistoryId?.get(),journal:window.matchJournal?.get()}));status('端末内に保存済み');available();}catch(err){status('保存失敗：'+err.message);}};
function lock(v){for(const k of keys)e(k).disabled=v;for(const k of ["a","b"])for(const i of [0,1]){const el=e(k+"Choice"+i);if(el)el.disabled=v;}}
e('start').addEventListener('click',()=>{if(e('preview').hidden)return;window.matchJournal?.load();active=true;lock(true);saveMatch();});
e('start').addEventListener('click',ev=>{if((active||!e('resume').disabled)&&!confirm('現在の対戦を新規対戦で上書きしますか？')){ev.stopImmediatePropagation();ev.preventDefault();}else{active=false;}},true);
function validateMatch(v){
decode(encode(v));
const validOwner=side=>['A','B'].includes(side);
const validUnit=u=>u&&typeof u.name==='string'&&validOwner(u.owner)&&
  Number.isSafeInteger(u.models)&&u.models>=0&&Number.isSafeInteger(u.starting)&&u.starting>0&&
  u.models<=u.starting&&Number.isSafeInteger(u.health)&&u.health>=1&&
  Number.isSafeInteger(u.damage)&&u.damage>=0&&
  (!u.profile||(typeof u.profile.name==='string'&&typeof u.profile.source==='string'&&
    Array.isArray(u.profile.abilities)&&Array.isArray(u.profile.weapons)&&
    u.profile.weapons.every(w=>w&&typeof w.name==='string')));
const ph=v.phase, tr=v.tracker;
if(!['A','B'].every((side,i)=>ph.armies?.[side]===ROSTERS.find(r=>r.id===v.setup[['a','b'][i]])?.name&&typeof ph.armies?.[side]==='string'))
  throw Error('編成データが不正');
if(v.packState&&(!Array.isArray(v.packState.history)||!Array.isArray(v.packState.gains)||
  !['A','B'].every(side=>Number.isSafeInteger(v.packState[side])&&v.packState[side]>=0)))
  throw Error('パックの保存データが不正');
if(!ph.choices||!['A','B'].every(side=>validChoices(ph.armies[side],ph.choices[side]))||
  !tr.units.every(validUnit)||!tr.history.every(rows=>Array.isArray(rows)&&rows.every(validUnit))||
  !tr.scored.every(key=>typeof key==='string'&&/^[AB][1-4]$/.test(key))||
  new Set(tr.scored).size!==tr.scored.length||
  !ph.history.every(row=>row&&typeof row.key==='string'&&['used','checked','skip'].includes(row.decision))||
  (ph.effectHistory!==undefined&&(!Array.isArray(ph.effectHistory)||
    !ph.effectHistory.every(row=>row&&validOwner(row.owner)&&typeof row.name==='string'))))
  throw Error('対戦状態または履歴が不正');
if(ph.sharedHistory!==undefined&&(!Array.isArray(ph.sharedHistory)||!ph.sharedHistory.every(key=>{
  try {const parsed=JSON.parse(key);return Array.isArray(parsed)&&validOwner(parsed[0])&&typeof parsed[1]==='string';}
  catch{return false;}
})))throw Error('能力記録の形式が不正');

for(const key of ['unitHistory','reviewHistory']){
if(v.phase[key]!==undefined&&(!Array.isArray(v.phase[key])||!v.phase[key].every(entry=>{
  try{return Array.isArray(JSON.parse(entry));}catch{return false;}
})))throw Error('能力履歴の形式が不正');
}
}
function resume(raw){const v=decode(raw);for(const k of keys){if(!Array.from(e(k).options).some(o=>o.value===v.setup[k]))throw Error('編成または設定が見つかりません');}validateMatch(v);
window.matchJournal?.validate(v.journal,v,validateMatch);
const old=active&&JSON.parse(JSON.stringify({...snapshot(),setup:Object.fromEntries(keys.map(k=>[k,e(k).value])),
  matchId:window.matchHistoryId?.get(),journal:window.matchJournal?.get()}));
function applySaved(input){
 for(const k of keys){e(k).value=input.setup[k];e(k).onchange?.();}
 window.restoreChoices?.(input.phase.choices);
 e('start').onclick();
 if(e('preview').hidden)throw Error('設定復元失敗');
 restore(input);
 window.matchHistoryId?.set(input.matchId);
 window.matchJournal?.load(input.journal);
}
busy=true;
try{applySaved(v);active=true;lock(true);}
catch(err){
 if(old){applySaved(old);saveAfterRestore();}
 else {
  for(const id of ['preview','phasePanel','tracker','supportPanel'])e(id).hidden=true;
  window.matchJournal?.load();
  lock(false);
 }
 throw err;
}
finally{busy=false;}
saveMatch();status('対戦を再開しました');
}
function saveAfterRestore(){queueMicrotask(()=>window.matchJournal?.observe(snapshot()));}
e('resume').onclick=()=>{if(active&&!confirm('保存済みの対戦を読み込みますか？'))return;try{resume(localStorage.getItem(SAVE_KEY));}catch(err){status('再開失敗：'+err.message);}};
window.matchPersistence={
 undo(v){
 if(!active)return false;
 const old=JSON.parse(JSON.stringify(snapshot()));
 busy=true;
 try{restore(v);return true;}
 catch(err){restore(old);status('取り消し失敗：'+err.message);return false;}
 finally{busy=false;}
},
 export(){return localStorage.getItem(SAVE_KEY);},
 import(raw){if(active&&!confirm('現在の対戦をファイルの内容で置き換えますか？'))return;resume(raw);}
};
e('erase').onclick=()=>{if(!confirm('端末内の保存を削除しますか？'))return;try{localStorage.removeItem(SAVE_KEY);active=false;lock(false);for(const id of ["preview","phasePanel","tracker","supportPanel"])e(id).hidden=true;status('保存削除済み。新規対戦を開始してください');available();}catch(err){status('削除失敗：'+err.message);}};available();}
