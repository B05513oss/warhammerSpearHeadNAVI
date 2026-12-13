'use strict';
(function(){
const KEY='spearhead-navi-history-v1';
function resultRecord(phase,tracker,setup,id,at){if(!phase?.s?.done)throw Error('対戦終了後に記録できます');const {A,B}=tracker.points;if(![A,B].every(x=>Number.isSafeInteger(x)&&x>=0))throw Error('得点不正');return {id,at,setup:{...setup},A,B,result:A===B?'引分':A>B?'自軍勝利':'敵軍勝利'};}
function appendResult(rows,r){return rows.some(x=>x.id===r.id)?rows:[r,...rows];}
if(typeof module!=='undefined')module.exports={resultRecord,appendResult};
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id);let matchId=null;
function read(){const rows=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(rows))throw Error('履歴形式不正');return rows;}
function render(){try{$('historyRows').replaceChildren();for(const r of read()){const p=document.createElement('p');p.textContent=`${r.at} / ${r.setup.a} 対 ${r.setup.b} / ${r.A} - ${r.B} VP / ${r.result}`;$('historyRows').append(p);}}catch(e){$('historyStatus').textContent=e.message;}}
window.matchHistoryId={get:()=>matchId,set:v=>{matchId=v||null;}};
$('start').addEventListener('click',()=>{if(!$('preview').hidden){matchId=crypto.randomUUID?.()||Date.now()+'-'+Math.random();window.saveMatch?.();}});
$('recordResult').onclick=()=>{try{const p=window.phaseStore.get();if(!matchId)matchId=crypto.randomUUID?.()||Date.now()+'-'+Math.random();const r=resultRecord(p,window.trackerStore.get(),Object.fromEntries(['a','b','pack','mode'].map(k=>[k,$(k).value])),matchId,new Date().toISOString());localStorage.setItem(KEY,JSON.stringify(appendResult(read(),r)));window.saveMatch?.();$('historyStatus').textContent='戦績を保存しました';render();}catch(e){$('historyStatus').textContent=e.message;}};
$('viewMode').onchange=()=>{document.body.classList.toggle('compact',$('viewMode').value==='compact');};render();
})();
