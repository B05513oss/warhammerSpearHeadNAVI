/* Guided attack batch: tabletop eligibility and all modifiers confirmed manually. */
const CombatBatch=(()=>{
 const int=(n,min,max)=>{if(!Number.isSafeInteger(n)||n<min||n>max)throw Error('数値範囲を確認');return n;};
 const dice=(a,n)=>{if(!Array.isArray(a)||a.length!==n)throw Error(`ダイスは${n}個必要`);return a.map(x=>int(x,1,6));};
 const pass=(x,t)=>x!==1&&x>=t;
 function thresholds(hit,wound,save,hitMod,woundMod,saveMod,rend){for(const n of [hit,wound,save])int(n,2,7);for(const n of [hitMod,woundMod,saveMod])int(n,-10,10);int(rend,0,10);const cap=n=>Math.max(-1,Math.min(1,n));return {hit:Math.max(2,hit-cap(hitMod)),wound:Math.max(2,wound-cap(woundMod)),save:Math.max(2,save-Math.min(1,saveMod-rend))};}
 function hits(rolls,t,crit){int(t,2,7);if(!['none','mortal','auto','double'].includes(crit))throw Error('クリティカル種別');let normal=0,auto=0,mortal=0;for(const x of dice(rolls,rolls.length)){if(x===6&&crit==='mortal')mortal++;else if(x===6&&crit==='auto')auto++;else if(x===6&&crit==='double')normal+=2;else if(pass(x,t))normal++;}return {normal,auto,mortal};}
 function wounds(h,rolls,t){int(t,2,7);return h.auto+dice(rolls,h.normal).filter(x=>pass(x,t)).length;}
 function saves(n,rolls,t){int(t,2,27);return n-dice(rolls,n).filter(x=>x!==1&&x>=t).length;}
 function damage(n,m,values){return diceDamage(values,n+m);}
 function diceDamage(values,n){if(!Array.isArray(values)||values.length!==n)throw Error('ダメージ個数を確認');return values.reduce((s,x)=>s+int(x,0,100),0);}
 function ward(n,rolls,t){int(n,0,10000);if(t===0)return n;int(t,2,7);return n-dice(rolls,n).filter(x=>x>=t).length;}
 function apply(units,i,j,n,change){const a=units[i],b=units[j];if(!a?.models||a.reserve||!b?.models||b.reserve||a.owner===b.owner)throw Error('攻撃側・敵対象を確認');int(n,0,10000);return units.map((u,k)=>k===j&&n?change(u,'damage',n):u);}
 function equipmentHint(u,phase){if(u?.roster!=='84b8b1b4f82ee92372a7214989b418b128608edd571d2985e6cf8ea65ad9b845:1'||u.profile?.name!=='Wolfgit Retinue')return '';if(![1,2].includes(u.models))return '';const jaws=2*u.models;return phase===3?(u.models===2?'弓：2回（弓装備1体）':'弓：0または2回（生存兵の装備を確認）'):phase===5?(u.models===2?'槍：2回／顎：4回':'槍：0または2回（生存兵の装備を確認）／顎：'+jaws+'回'):'';}
 function weaponOptions(u,phase){return (Array.isArray(u?.profile?.weapons)?u.profile.weapons:[]).filter(w=>w&&w.name&&w.mode===(phase===3?"ranged":phase===5?"melee":""));}
 function numericProfile(v){if(typeof v==='number')return v;if(typeof v==='string'&&/^\d+$/.test(v))return Number(v);if(v==='-')return 0;return null;}
 function weaponDefaults(w){const safe=(v,min,max,fallback)=>{v=numericProfile(v);return Number.isInteger(v)&&v>=min&&v<=max?v:fallback;};return {hit:safe(w?.hit,2,6,3),wound:safe(w?.wound,2,6,3),rend:safe(w?.rend,0,10,0),damage:safe(w?.damage,0,100,1)};}
 function attackCount(w,participants,alive){int(alive,1,200);int(participants,1,alive);const a=numericProfile(w?.attacks);if(!Number.isSafeInteger(a)||a<1)return null;const n=a*participants;return n<=200?n:null;}
 function traitHints(w){const t=String(w?.traits||'');const m=t.match(/(?:^|[,;]\s*)Crit \((Mortal|Auto-wound|2 Hits)\)(?=[,;]|$)/i);return {crit:m?({'mortal':'1','auto-wound':'2','2 hits':'3'})[m[1].toLowerCase()]:'0',text:t};}
 function confirmedWeaponBonus(w,confirm){const tokens=String(w?.traits||'').split(/[,;]\s*/).map(t=>t.trim());let rend=0,damage=0;const notes=[];for(const t of new Set(tokens)){if(t==='Charge (+1 Damage)'&&w.mode==='melee'&&confirm('このターンに攻撃側は突撃しましたか？')){damage++;notes.push(t);}const m=t.match(/^Anti-(Infantry|Cavalry|Monster|Hero|Wizard|Priest|Fly|charge) \(\+1 Rend\)$/i);if(m&&confirm(m[1].toLowerCase()==='charge'?'対象はこのターンに突撃しましたか？':'対象は '+m[1]+' キーワードを持ちますか？')){rend++;notes.push(t);}}return {rend,damage,notes};}
 function weaponReview(w){const tokens=String(w?.traits||'').split(/[,;]\s*/).map(t=>t.trim().toLowerCase());return {companion:tokens.includes('companion'),shootInCombat:tokens.includes('shoot in combat')};}
 function fixedDamage(count,value){int(count,0,400);int(value,0,100);return Array(count).fill(value);}
 function thresholdSummary(t){return `命中 ${t.hit}+ / 負傷 ${t.wound}+ / セーブ ${t.save>6?'成功不可':t.save+'+'}`;}
 return {weaponReview,confirmedWeaponBonus,numericProfile,traitHints,fixedDamage,thresholdSummary,attackCount,weaponOptions,weaponDefaults,equipmentHint,int,dice,thresholds,hits,wounds,saves,damage,ward,apply};
})();
if(typeof module!=='undefined')module.exports=CombatBatch;
