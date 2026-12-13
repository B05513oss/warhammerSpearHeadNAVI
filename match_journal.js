(() => {
  'use strict';
  const ownerName = {A: '自軍', B: '敵軍'};
  const categories = ['進行','能力','リアクション','効果','部隊','戦闘','ダイス','作戦目標','作戦カード','得点','ゲームパック','取消'];
  const copy = value => JSON.parse(JSON.stringify(value));
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const get = id => document.getElementById(id);
  let events = [], previous, undo = [], filter = '', ownerFilter = '', target;
  const limit=48;
  const undoBudget=700000;
  const sections=['phase','tracker','packState'];

  function reverseDelta(before,after){
    const changes=[];
    for(const section of sections){
      const old=before[section]??null, current=after[section]??null;
      if(old===null||current===null){
        if(!same(old,current))changes.push([section,null,old]);
        continue;
      }
      for(const key of new Set([...Object.keys(old),...Object.keys(current)])){
        if(!same(old[key],current[key]))
          changes.push(Object.hasOwn(old,key)?[section,key,old[key]]:[section,key]);
      }
    }
    return changes;
  }
  function reverse(snapshot,changes){
    const state=copy(snapshot);
    for(const [section,key,value] of changes){
      if(!sections.includes(section)||['__proto__','constructor','prototype'].includes(key))
        throw Error('取り消し履歴の項目が不正');
      if(key===null){state[section]=value??null;continue;}
      state[section]??={};
      if(value===undefined)delete state[section][key];
      else state[section][key]=value;
    }
    return state;
  }
  function checkpoint(current){
    undo.push({from:events.length,changes:reverseDelta(previous,current)});
    while(undo.length>limit||JSON.stringify(undo).length>undoBudget)undo.shift();
  }
  function add(type, owner, text, ability = '') {
    events.push({type, owner, text, ability});
  }
  function changedRows(before, after, report) {
    const keys = new Set(before.map(row => JSON.stringify(row)));
    after.filter(row => !keys.has(JSON.stringify(row))).forEach(report);
  }
  function abilityEntry(key, type, action) {
    let parts;
    try { parts = JSON.parse(key); } catch { return; }
    if (!Array.isArray(parts)) return;
    const name = parts.find(part => ABILITIES.some(rule => rule.name === part) ||
      UNIT_REMINDERS.some(rule => rule.name === part));
    const owner = parts.find(part => part === 'A' || part === 'B');
    add(type, owner, (name || 'ユニット固有能力') + '：' + action, name);
  }
  function observe(current) {
    if (same(previous, current)) return;
    const p = current.phase, t = current.tracker;
    if (!previous) {
      if (!events.length) add('進行', p.s.actor, '対戦開始');
    } else {
      const old = previous.phase, prior = previous.tracker;
      const start=events.length;
      checkpoint(current);
      if (!same(old.s, p.s)) {
        const text = p.s.done ? '対戦終了｜自軍 ' + t.points.A + ' VP / 敵軍 ' + t.points.B + ' VP' :
          p.s.awaitFirst ? '次のラウンドの先攻を決定' : '第'+p.s.round+'ラウンド / '+LABELS[p.s.phase];
        add('進行', p.s.actor, text);
      }
      changedRows(old.history,p.history,row=>abilityEntry(row.key,'能力',{used:'使用を記録',checked:'条件を確認',skip:'見送り'}[row.decision]));
      changedRows(old.unitHistory,p.unitHistory,key=>abilityEntry(key,'能力','使用を記録'));
      changedRows(old.reviewHistory,p.reviewHistory,key=>{
        abilityEntry(key,JSON.parse(key)[0]==='reaction'?'リアクション':'能力','条件の確認を記録');
      });
      changedRows(p.unitHistory,old.unitHistory,key=>abilityEntry(key,'取消','使用記録を取消'));
      changedRows(old.effectHistory,p.effectHistory,row=>add('効果',row.owner,(row.name||'効果')+'を記録',row.name));
      changedRows(p.effectHistory,old.effectHistory,row=>add('効果',row.owner,(row.name||'効果')+'を解除',row.name));
      t.units.forEach((unit,i)=>{
        const was=prior.units[i];
        if (!was || was.name!==unit.name || was.owner!==unit.owner) {
          add('部隊',unit.owner,unitNameJa(unit.name)+'を登録');
        } else if (!same(was,unit)) {
          const details=[];
          if(was.models!==unit.models) details.push('モデル '+was.models+' → '+unit.models);
          if(was.reserve!==unit.reserve) details.push(unit.reserve?'予備戦力へ':'戦場に登場');
          if(was.damage!==unit.damage) details.push('ダメージ '+(was.damage??0)+' → '+(unit.damage??0));
          add('部隊',unit.owner,unitNameJa(unit.name)+'：'+(details.join(' / ')||'状態を更新'));
        }
      });
      for(const side of ['A','B']){
        const cardStage={hand:'手札',command:'指揮使用',discard:'破棄',tactic:'達成未得点',scored:'得点済み'};
        for(const card of t.cards[side]){
          const oldCard=prior.cards[side].find(item=>item.id===card.id);
          if(!oldCard||oldCard.state!==card.state)
            add('作戦カード',side,card.name+'：'+(cardStage[card.state]||'状態を更新'));
        }
        for(const card of prior.cards[side]){
          if(!t.cards[side].some(item=>item.id===card.id))add('作戦カード',side,card.name+'：登録を取り消し');
        }
        const points=t.points[side]-prior.points[side];
        if(points||t.scored.includes(side+p.s.round)!==prior.scored.includes(side+p.s.round))
          add('得点',side,'得点 '+prior.points[side]+' → '+t.points[side]+' VP');
      }
      if(!same(previous.packState,current.packState))add('ゲームパック',null,'パックの管理状態を更新');
      for(const [key,text] of [['sharedHistory','共通能力の使用記録'],['factionTokens','陣営トークン'],
        ['ossiRows','オシアーク命令'],['fightOrder','戦闘順']]){
        if(!same(old[key],p[key]))add('能力',null,text+'を更新');
      }
      if(prior.units.length>t.units.length)add('部隊',null,'部隊の登録を取り消し');
      if(start===events.length)add('進行',p.s.actor,'対戦の管理状態を更新');
    }
    previous = copy(current);
    update();
  }
  let lastCount = -1;
  function render(container, force=false) {
    if(target===container && container.querySelector('.journal-rows') && lastCount===events.length&&!force) return;
    const top=container.querySelector('.journal-rows')?.scrollTop||0;
    target=container;
    lastCount=events.length;
    const controls=document.createElement('div');
    controls.className='journal-filters';
    for(const [title,options,value,set] of [
      ['種類',categories,filter,v=>filter=v],['所属',['A','B'],ownerFilter,v=>ownerFilter=v]
    ]){
      const label=document.createElement('label');
      label.textContent=title+' ';
      const select=document.createElement('select');
      for(const item of ['',...options])select.add(new Option(ownerName[item]||item||'すべて',item));
      select.value=value;
      select.onchange=()=>{set(select.value);render(container,true);};
      label.append(select);
      controls.append(label);
    }
    const list=document.createElement('ol');
    list.className='journal-rows';
    list.tabIndex=0;
    for(const row of events){
      if(filter&&row.type!==filter||ownerFilter&&row.owner!==ownerFilter)continue;
      const item=document.createElement('li');
      item.textContent=[row.voided?'取消済み':null,row.type,ownerName[row.owner],row.text].filter(Boolean).join(' / ');
      if(row.ability){
        const button=document.createElement('button');
        button.textContent='説明';
        button.onclick=()=>{
          const rule=ABILITIES.find(r=>r.name===row.ability)||UNIT_REMINDERS.find(r=>r.name===row.ability);
          window.workspaceInfo.open(rule?naviInfo.ability(rule):row.ability);
        };
        item.append(button);
      }
      list.append(item);
    }
    container.replaceChildren(controls,list);
    list.scrollTop=top;
  }
  const button = document.createElement('button');
  button.id='undoMatch';
  button.textContent='↶';button.title='直前の対戦操作を戻す';button.setAttribute('aria-label',button.title);
  button.onclick=()=>{
    const entry=undo.at(-1);
    if(!entry||!previous)return;
    const restored=reverse(previous,entry.changes);
    if(!window.matchPersistence.undo(restored))return;
    undo.pop();
    previous=copy(restored);
    for(const event of events.slice(entry.from)){
      if(event.type!=='取消')event.voided=true;
    }
    add('取消',null,'直前の対戦操作を取り消しました');
    window.saveMatch?.();
    update();
  };
  get('layoutControls').append(button);
  function update(){
    button.disabled=!undo.length;
    if(target?.querySelector('.journal-rows')) render(target);
  }
  window.matchJournal={
    observe,render,get:()=>({events,undo}),
    record(type,owner,text){add(type,owner,text);window.saveMatch?.();update();},
    validate(value,current,validateMatch){
      if(value===undefined)return;
      if(!Array.isArray(value?.events)||!value.events.every(e=>e&&categories.includes(e.type)&&
        typeof e.text==='string'&&[undefined,null,'A','B'].includes(e.owner)))throw Error('対戦ログの形式が不正');
      if(value.undo===undefined)return;
      if(!Array.isArray(value.undo)||value.undo.length>limit||JSON.stringify(value.undo).length>undoBudget)
        throw Error('取り消し履歴が上限を超えています');
      let state={phase:current.phase,tracker:current.tracker,packState:current.packState};
      let maxFrom=value.events.length;
      for(const entry of [...value.undo].reverse()){
        if(!Number.isSafeInteger(entry?.from)||entry.from<0||entry.from>maxFrom||
           !Array.isArray(entry.changes)||!entry.changes.length||
           !entry.changes.every(change=>Array.isArray(change)&&change.length>=2&&change.length<=3&&
             (change[1]===null||typeof change[1]==='string')))
          throw Error('取り消し履歴の形式が不正');
        state=reverse(state,entry.changes);
        validateMatch({...state,setup:current.setup});
        maxFrom=entry.from;
      }
    },
    load(value){events=value?.events||[];previous=undefined;undo=value?.undo||[];lastCount=-1;update();}
  };
  update();
  const download=document.createElement('button');
  download.textContent='対戦データを書き出す';
  download.onclick=()=>{
    const raw=window.matchPersistence.export();
    if(!raw){get('saveStatus').textContent='保存済み対戦がありません';return;}
    const href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=href;link.download='spearhead-match.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
  };
  const input=document.createElement('input');
  input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','対戦データを読み込む');
  input.onchange=async()=>{
    const file=input.files[0];
    if(!file)return;
    try { window.matchPersistence.import(await file.text()); }
    catch(error){get('saveStatus').textContent='読み込み失敗：'+error.message;}
    finally{input.value='';}
  };
  get('savePanel').append(download,input);
})();
