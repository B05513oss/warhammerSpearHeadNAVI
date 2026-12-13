(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const bar=document.createElement('footer');
  bar.id='matchGuide';
  const message=document.createElement('button');
  message.type='button';
  message.setAttribute('aria-label','現在の案内を確認');
  const next=document.createElement('button');
  next.type='button';
  next.textContent='次の案内';
  next.setAttribute('aria-label','次の案内を表示');
  const count=document.createElement('span');
  count.setAttribute('aria-live','polite');
  bar.append(message,count,next);
  document.body.append(bar);
  const notice=document.createElement('button');notice.id='battleNotice';notice.type='button';notice.setAttribute('aria-live','polite');document.body.insertBefore(notice,document.body.firstChild);const side=document.createElement('span'),noticeText=document.createElement('span');notice.append(side,noticeText);const guideDetail=document.createElement('div'),noticeDetail=document.createElement('div');guideDetail.id='guideDetail';noticeDetail.id='noticeDetail';guideDetail.hidden=noticeDetail.hidden=true;bar.before(guideDetail);notice.after(noticeDetail);function toggle(button,panel){panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden));}message.setAttribute('aria-expanded','false');notice.setAttribute('aria-expanded','false');notice.onclick=()=>toggle(notice,noticeDetail);
  let entries=[], index=0;
  function update(){
    const p=get('phasePanel').hidden?null:window.phaseStore.get();
    const s=p?.s;
    let rows=[];
    if(!s) rows.push({name:'編成と能力を選択してください',target:'#setupPanel'});
    else if(s.done) {
      const {A,B}=trackerStore.get().points;
      rows.push({name:'対戦終了｜'+(A===B?'引き分け':A>B?'自軍勝利':'敵軍勝利')+'｜'+A+' 対 '+B+' VP',target:'#vp',screen:'score'});
    }
    else if(s.awaitFirst) rows.push({name:'次のラウンドの先攻・後攻を決定してください',target:'#priority',screen:'phase'});
    else {
      const owner=r=>r.owner==='A'?'自軍':'敵軍';
      const guide=window.phaseGuidance;
      if(s.phase===6&&!trackerStore.get().scored.includes(s.actor+s.round))
        rows.push({name:'作戦目標と作戦カードを確認し、得点を確定してください',target:'#scoreTurn',screen:'score'});
      for(const effect of p.effectHistory||[]){
        if(effectStatus(effect,s)!=='active') rows.push({name:owner(effect)+'「'+effect.name+'」の終了条件を確認'});
      }
      const candidates=[...(guide?.items||[]).filter(r=>r.required),...(guide?.candidates||[]).filter(r=>!isReactionCandidate(r)||!(guide?.reviews||[]).some(v=>v.checked&&v.owner===r.owner&&v.instance===r.instance&&v.name===r.name&&v.source===r.source&&v.page===r.page)),
        ...(guide?.items||[]).filter(r=>!r.required),...(guide?.reviews||[]).filter(r=>!r.checked&&isReactionCandidate(r))];
      const seen=new Set();
      for(const r of candidates){
        const key=JSON.stringify([r.owner,r.source,r.page,r.name,r.instance]);
        if(seen.has(key))continue;
        seen.add(key);
        const reaction=isReactionCandidate(r);
        const facts=naviInfo.battleFacts(r,p,trackerStore.get().units,{
          inWindow:reaction?undefined:true,
        });
        const record=naviInfo.ability(r,facts);
        if(['timing','used','limit','target'].includes(record.code))continue;
        const action=record.code==='available'?'を使用できます':
          reaction?'のリアクション誘発条件を確認してください':'の使用条件を確認してください';
        rows.push({name:owner(r)+'「'+r.name+'」'+action,rule:r,record,screen:'phase'});
      }
      if(!rows.length)rows.push({name:'第'+s.round+'ラウンド・'+LABELS[s.phase]+'の処理を確認してください',target:'#phaseControls',screen:'phase'});
    }
    if(rows.map(r=>r.name).join('\n')!==entries.map(r=>r.name).join('\n'))index=0;
    entries=rows;
    message.textContent=entries[index].name;
    const entry=entries[index];const owner=entry.rule?.owner||(entry.name.startsWith('敵軍')?'B':entry.name.startsWith('自軍')?'A':null);notice.dataset.owner=owner||'common';side.textContent=owner==='B'?'⚔ 敵軍':owner==='A'?'◆ 自軍':'ⓘ 共通';noticeText.textContent=owner?entry.name.replace(/^(敵軍|自軍)(?=「)/,''):'注意事項は下部ガイドを確認';notice.title=entry.name;notice.setAttribute('aria-label',entry.name+'。詳細を表示');
    guideDetail.textContent=entry.name;noticeDetail.textContent=entry.name;message.title=entries[index].name;
    message.setAttribute('aria-label',entries[index].name+'。詳細を確認');
    count.textContent=entries.length>1?(index+1)+' / '+entries.length+' 件':'';
    next.hidden=entries.length<2;
  }
  next.onclick=()=>{index=(index+1)%entries.length;update();};
  message.onclick=()=>{
    toggle(message,guideDetail);if(guideDetail.hidden)return;
    const entry=entries[index];
    if(entry.screen)document.querySelector('[data-screen="'+entry.screen+'"]')?.click();
    const r=entry.rule;
    const details=entry.record||entry.name;
    document.querySelectorAll('.guide-highlight').forEach(el=>el.classList.remove('guide-highlight'));

    window.workspaceInfo.open(details);
    let target=entry.target&&document.querySelector(entry.target);
    if(r){
      const scope=r.owner==='B'?get('enemyWindow'):get('ownWindow');
      target=[...scope.querySelectorAll('[data-guide-detail]')].find(el=>el.dataset.guideDetail.split('\n')[0]===r.name);
    }
    if(target){
      if(target.closest('#ownWindow'))window.workspacePanels.setOpen('own',true);
      if(target.closest('#enemyWindow'))window.workspacePanels.setOpen('enemy',true);
      for(let parent=target.parentElement;parent;parent=parent.parentElement){
        if(parent.tagName==='DETAILS')parent.open=true;
      }
      target.classList.add('guide-highlight');
      target.scrollIntoView({block:'nearest'});
    }
  };
  const observer=new MutationObserver(update);
  for(const id of ['phaseStatus','vp','abilityList','phasePanel'])observer.observe(get(id),
    {childList:true,subtree:true,attributes:id==='phasePanel',attributeFilter:id==='phasePanel'?['hidden']:undefined});
  update();
})();
