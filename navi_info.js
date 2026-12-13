'use strict';

const naviInfo = (() => {
  const fields = {
    name:'名称', timing:'発動タイミング', condition:'発動条件', declaration:'宣言',
    target:'対象', effect:'効果', limit:'使用制限', duration:'持続時間', end:'終了条件',
    status:'現在の使用可否', reason:'使用できない理由', source:'参照資料'
  };
  const missing='資料に明示された情報なし';
  const phases={start:'ターン開始',hero:'英雄',movement:'移動',shooting:'射撃',
    charge:'突撃',combat:'戦闘',turn_end:'ターン終了',reaction:'リアクション',
    passive:'常時',first_round:'第1ラウンド開始',round_start:'ラウンド開始'};
  const periods={turn:'ターン',round:'ラウンド',battle:'バトル',phase:'フェイズ'};
  const owners={A:'自軍',B:'敵軍'};
  const probe = (code, status, reason) => ({code,status,reason});
  const nodes=new WeakMap();

  function assess(rule, facts={}){
    if(!owners[rule.owner])return probe('unknown','判定情報不足','所属軍を確定してください');
    if(!facts.active)return probe('timing','発動タイミングではない','対戦中のフェイズで確認できます');
    const phasesKnown=rule.phase_prompt?.event?[rule.phase_prompt.event]:rule.phases;
    const relation=rule.phase_prompt?.relation||rule.relation;
    const event=rule.phase_prompt?.event||rule.event;
    const ordinary=['start','hero','movement','shooting','charge','combat','turn_end'];
    const wrongEvent=ordinary.includes(event)&&event!==facts.event;
    const wrongRound=(event==='first_round'||event==='round_start')&&
      (facts.event!=='start'||(facts.first!==undefined&&facts.actor!==facts.first)||
       (event==='first_round'&&facts.round!==undefined&&facts.round!==1));
    const wrongPhase=event==='phase'&&!['movement','charge','combat'].includes(facts.event);
    if (wrongEvent||wrongRound||wrongPhase||(Array.isArray(phasesKnown)&&!phasesKnown.includes(facts.event))||
       (relation==='own'&&facts.actor!==rule.owner)||(relation==='enemy'&&facts.actor===rule.owner)||
       (facts.inWindow===false))return probe('timing','発動タイミングではない','フェイズまたは行動側が一致しません');
    if(facts.usedNow)return probe('used','使用済み','現在のタイミングで使用を記録済み');
    if(facts.limitReached)return probe('limit','使用制限に到達','該当範囲の使用枠を消費済み');
    if(facts.targets===0)return probe('target','対象が存在しない','登録状態に条件を満たす対象がありません');
    if(rule.automatic_legality!==false&&(!rule.event?.startsWith('reaction')||facts.triggerVerified===true||facts.conditionsVerified===true)&&facts.conditionsVerified===true&&facts.inWindow===true&&
       (!facts.requiresTargets||facts.targets>0))return probe('available','使用可能','');
    if(rule.event?.startsWith('reaction')&&facts.inWindow===undefined)return probe('unknown','判定情報不足','誘発イベントが発生したか公式条件と盤面で確認してください');
    if((!facts.inWindow&&!phasesKnown)||(facts.requiresTargets&&facts.targets===undefined))
      return probe('unknown','判定情報不足','発動タイミング、誘発イベントまたは対象を確認してください');
    return probe('confirm','使用条件の確認が必要','公式資料と盤面で条件・対象を確認してください');
  }

  function battleFacts(rule,match,units,context={}){
    const s=match?.s;
    if(!s)return {active:false};
    const event=['start','hero','movement','shooting','charge','combat','turn_end'][s.phase];
    const turn=s.round+':'+s.actor;
    const occurrence=turn+':'+s.phase;
    const scope={battle:'battle',round:s.round,turn}[rule.period]??occurrence;
    const key=JSON.stringify([rule.owner,rule.name,scope]);
    const used=(match.history||[]).filter(row=>row.key===key&&row.decision==='used');
    let reminderUsed=false;
    if(rule.instance!==undefined&&typeof reminderKey==='function'){
      const managed=typeof managedReminder==='function'?managedReminder(rule,units?.[rule.instance],s):null;
      reminderUsed=managed??(match.unitHistory||[]).includes(reminderKey(rule,s));
    }
    const targetFilter=['owner','opponent'].includes(rule.target_query?.side)?rule.target_query:null;
    const targets=targetFilter&&Array.isArray(units)?units.filter(unit=>
      unit.owner===(targetFilter.side==='owner'?rule.owner:rule.owner==='A'?'B':'A')&&
      unit.models>0&&!unit.reserve&&(!targetFilter.unit||unit.profile?.name===targetFilter.unit)
    ).length:undefined;
    return {active:!s.done&&!s.awaitFirst,event,actor:s.actor,round:s.round,first:s.first,
      usedNow:reminderUsed||used.some(row=>row.occurrence===occurrence),
      limitReached:!!rule.period&&['army','ability'].includes(rule.limit_scope)&&used.length>0,
      requiresTargets:!!targetFilter,targets,...context};
  }

  function reference(value){
    return [value.source?'資料ID '+value.source:'',value.page?'p.'+value.page:''].filter(Boolean).join(' ');
  }
  function ability(rule,facts){
    const engine=rule.owner?assess(rule,facts):probe('unknown','判定情報不足','対戦で所属と使用状況が決まります');
    const kind=rule.event?.startsWith('reaction')?'リアクション':'能力';
    return {kind,name:rule.name,owner:rule.owner,...engine,
      timing:rule.timing||phases[rule.phase_prompt?.event||rule.event],
      condition:rule.condition||rule.manual_condition||rule.trigger||rule.trigger_ja,
      declaration:rule.declaration,
      target:rule.target,
      effect:rule.effect||rule.note_ja,
      limit:rule.limit||rule.structured_review?.limit_ja||
        (rule.period&&periods[rule.period]&&rule.limit_scope?periods[rule.period]+'単位（詳細は資料参照）':undefined),
      duration:rule.duration,end:rule.end,source:reference(rule)};
  }
  function profileReference(profile){
    if(!profile)return '';
    return [reference(profile),profile.review_status==='text_transcribed_visual_pending'?'原文転記・画像照合未完了':''].filter(Boolean).join(' / ');
  }
  function unit(unit, profile=unit.profile){
    return {kind:'ユニット',name:unit.name,owner:unit.owner,
      status:unit.reserve?'予備戦力':unit.models===0?'残存モデルなし':'登録済み',
      effect:['モデル '+unit.models+'/'+unit.starting,
        profile?['移動 '+(profile.move??'未登録'),'生命力 '+(profile.health??'未登録'),'セーブ '+(profile.save??'未登録'),'支配力 '+(profile.control??'未登録')].join(' / '):'',
        profile?.abilities?.length?'登録能力：'+profile.abilities.join(' / '):'',
        profile?.equipment_note?'装備注記：'+profile.equipment_note:''].filter(Boolean).join('\n'),
      source:profile&&profileReference(profile)};
  }
  function weapon(item,profile,owner){
    return {kind:'武器',name:item.name,owner,
      timing:item.mode==='ranged'?'射撃':'近接',
      effect:['射程 '+(item.range??'―'),'攻撃 '+item.attacks,'命中 '+item.hit,
        '負傷 '+item.wound,'貫通 '+item.rend,'ダメージ '+item.damage,item.traits].filter(Boolean).join(' / '),
      status:'使用条件の確認が必要',reason:'射程・相手・盤面状況を確認してください',source:profileReference(profile)};
  }
  function effect(row,active){
    return {kind:'特殊効果',name:row.name,owner:row.owner,status:active?'継続中':'終了条件を確認',
      duration:periods[row.scope]||row.scope,condition:row.condition,end:row.end,
      source:reference(row)};
  }
  function bind(node,record){
    nodes.set(node,record);
    node.dataset.naviInfo='';
    if(node.tabIndex<0)node.tabIndex=0;
  }
  function lines(record){
    return Object.entries(fields).map(([key,label])=>[label,record[key]===undefined||record[key]===null||record[key]===''?missing:record[key]]);
  }
  function render(mount,record){
    const heading=document.createElement('strong');
    heading.textContent=[record.kind,owners[record.owner]].filter(Boolean).join(' / ');
    const list=document.createElement('dl');
    list.className='navi-detail-list';
    const status=document.createElement('p');
    status.className='navi-detail-status';
    status.textContent=record.status||missing;
    for(const [label,value] of lines(record)){
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=label;dd.textContent=value;
      list.append(dt,dd);
    }
    mount.replaceChildren(heading,status,list);
  }

  return {assess,battleFacts,ability,unit,weapon,effect,bind,render,lines,get:node=>nodes.get(node)};
})();
if(typeof module!=='undefined')module.exports=naviInfo;
