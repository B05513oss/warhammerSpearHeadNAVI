'use strict';
const DESOLATION_COSTS=[1,2,3,4,5];
function packAdvice(pack,mode){return {doubles:mode==='double',supported:mode!=='double'||['Fire and Jade','Sand and Bone'].includes(pack),note:mode==='double'?'公式ダブルス資料 p.1：同じゲームパック2組と各プレイヤーの編成を準備。':'選択したゲームパックの現物カード・配置・得点条件を確認。'};}
function desolationSpend(balance,cost){if(!Number.isSafeInteger(balance)||balance<0||!DESOLATION_COSTS.includes(cost)||cost>balance)throw Error('荒廃ポイント不足または入力不正');return balance-cost;}
function tacticalChecklist(phase){return ({0:['手札と開始時能力を確認'],1:['強化能力の対象と持続期間を確認'],2:['目標確保と次の敵ターンの位置取りを検討'],3:['射撃対象と目標確保への影響を検討'],4:['突撃後の位置と反撃リスクを検討'],5:['戦闘順と残存部隊を検討'],6:['達成可能な作戦と目標得点を確認']})[phase]||[];}
if(typeof module!=='undefined')module.exports={packAdvice,desolationSpend,tacticalChecklist};
if(typeof document!=='undefined'){const e=id=>document.getElementById(id);function update(){const p=packAdvice(e('pack').value,e('mode').value);e('packNote').textContent=p.note+(p.supported?'':' この組み合わせは資料未確認。');const s=window.phaseStore?.get()?.s;e('tacticalNote').textContent=s?tacticalChecklist(s.phase).join(' / '):'対戦開始後に表示';}for(const id of ['pack','mode','start','advance','priorityA','priorityB','resume'])e(id).addEventListener('click',update);for(const id of ['pack','mode'])e(id).addEventListener('change',update);update();}
