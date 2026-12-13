/* Pure command ledger; UI integration pending. */
const OssiarchCommands=(()=>{
 const rules={'IMPENETRABLE RANKS':['combat','any'], 'RE-FORM RANKS':['movement','own','Mortek Guard'], 'REKNIT CONSTRUCT':['movement','own','Mortisan Soulreaper'], 'NADIRITE ASSAULT':['combat','any','Mortek Guard'], 'DEATHRIDER WEDGE':['charge','own','Kavalos Deathriders']};
 function spend(rows,ctx,unit,name){const r=rules[name];if(!r||!unit||!unit.id||!['self','enemy'].includes(unit.owner)||unit.dead||unit.reserve||unit.roster!=='3f9b6818767a57a08c08d010ad72c5f10e984fdbac7de041cdf448a976ae0445:1'||!Number.isInteger(ctx.round)||ctx.round<1||ctx.round>4||ctx.phase!==r[0]||(r[1]==='own'&&ctx.active!==unit.owner)||(r[2]&&unit.name!==r[2])||!['self','enemy'].includes(ctx.active))return null;
 if(["IMPENETRABLE RANKS","RE-FORM RANKS"].includes(name)&&rows.some(x=>x.owner===unit.owner&&["IMPENETRABLE RANKS","RE-FORM RANKS"].includes(x.name)))return null;
 const current=rows.filter(x=>x.round===ctx.round&&x.owner===unit.owner);if(current.length>=2||current.some(x=>x.unit===unit.id&&x.active===ctx.active&&x.phase===ctx.phase))return null;
 return [...rows,{round:ctx.round,owner:unit.owner,unit:unit.id,active:ctx.active,phase:ctx.phase,name}];}
 function remaining(rows,round,owner){return Math.max(0,2-rows.filter(x=>x.round===round&&x.owner===owner).length)}
 function context(s){return s&&!s.done&&!s.awaitFirst?{round:s.round,phase:['start','hero','movement','shooting','charge','combat','end'][s.phase],active:s.actor==='A'?'self':'enemy'}:null;}
 function adapt(u,i){return {...u,id:String(i),owner:u.owner==='A'?'self':'enemy',name:u.profile?.name||u.name,dead:!u.models};}
 function apply(rows,s,units,i,name,confirmed){const ctx=context(s),u=units[i];return confirmed&&ctx&&u&&['A','B'].includes(u.owner)?spend(rows,ctx,adapt(u,i),name):null;}
 function undo(rows,s){const ctx=context(s),last=rows[rows.length-1];return ctx&&last&&last.round===ctx.round&&last.phase===ctx.phase&&last.active===ctx.active?rows.slice(0,-1):null;}
 function notes(rows,s,u,i){const ctx=context(s);if(!ctx||!u?.models||u.reserve)return [];const owner=u.owner==='A'?'self':'enemy';return rows.filter(x=>x.round===ctx.round&&x.active===ctx.active&&x.phase===ctx.phase&&x.owner===owner&&x.unit===String(i)).map(x=>({'IMPENETRABLE RANKS':'加護ロール＋1（フェイズ終了まで）','NADIRITE ASSAULT':'近接武器 Crit (2 Hits)（フェイズ終了まで）','RE-FORM RANKS':'退却時の致命的ダメージなし','DEATHRIDER WEDGE':'特殊突撃：公式条件を手動確認','REKNIT CONSTRUCT':'回復・復帰は部隊管理で処理'}[x.name])).filter(Boolean);}
 return {spend,remaining,apply,undo,rules,notes};})();
if(typeof module!=='undefined')module.exports=OssiarchCommands;
