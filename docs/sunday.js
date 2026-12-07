'use strict';
(() => {
  const get = id => document.getElementById(id);
  const node = (tag, text) => Object.assign(document.createElement(tag), {textContent:text});
  const prefix = 'footfall:sunday:v1:';
  const days = (window.FOOTFALL?.daily || []).filter(([date]) =>
    new Date(date+'T00:00:00Z').getUTCDay() === 0).sort((a,b)=>a[0].localeCompare(b[0]));
  const byDate = new Map(days.map(row => [row[0], row]));
  const format = (value, unit) => Number.isFinite(value) ? value.toLocaleString('ko-KR') + unit : '자료 없음';
  const labels = ['날짜','여의도역','여의나루역','강수량','체감온도'];
  const median = values => {
    const sorted = values.filter(Number.isFinite).sort((a,b)=>a-b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length ? (sorted[middle] + sorted[Math.floor((sorted.length-1)/2)]) / 2 : null;
  };
  function observations(rows) {
    const wrap = node('div',''); wrap.className='data-table';
    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    for (const label of labels) head.append(node('th',label));
    const body = table.createTBody();
    for (const [date,station,riverside,,rain,feels] of rows) {
      const tr = body.insertRow();
      for (const value of [date,format(station,'명'),format(riverside,'명'),format(rain,'mm'),format(feels,'℃')]) tr.insertCell().textContent=value;
    }
    wrap.append(table); return wrap;
  }
  function evidence(date, rows) {
    const card=node('article','');
    card.append(node('h3',date),node('p','비교에 사용한 일요일 '+rows.length+'일'));
    if (!rows.length) {card.append(node('p','조건에 맞는 과거 관측이 없습니다.'));return card;}
    const main=node('p','여의도역 '+format(median(rows.map(r=>r[1])),'명'));main.className='metric';
    card.append(main,node('p','여의나루역 '+format(median(rows.map(r=>r[2])),'명')+' · 일별 하차 중앙값'));
    const weather=rows.filter(r=>Number.isFinite(r[4]));
    const rainy=weather.filter(r=>r[4]>=3);
    card.append(node('p','10~20시 강수 3mm 이상 '+rainy.length+'일 / 강수 관측 '+weather.length+'일'),
      node('p','비 온 날 여의도역 중앙값 '+format(median(rainy.map(r=>r[1])),'명')),
      node('p','10~20시 평균 체감온도의 중앙값 '+format(median(rows.map(r=>r[5])),'℃')));
    const details=node('details','');details.append(node('summary','비교 날짜와 관측값 보기'),observations(rows));card.append(details);
    return card;
  }
  function compare() {
    const dates=[get('first').value,get('second').value];
    const cutoff=[...dates].sort()[0];
    return {dates,cutoff,samples:dates.map(candidate=>days.filter(([date])=>date<cutoff &&
      date.slice(5,7)===candidate.slice(5,7) && Math.abs(Number(date.slice(8))-Number(candidate.slice(8)))<=7))};
  }
  function reset() {
    const {dates,cutoff,samples}=compare();
    const valid=dates.every(d=>byDate.has(d)) && dates[0]!==dates[1];
    get('proof').replaceChildren();
    get('reason').value='';get('choice').replaceChildren(new Option('후보 선택',''));
    get('result').hidden=true;get('status').textContent='';
    get('cutoff').textContent=valid?'공통 판단 시점: '+cutoff+' 시작 전': '서로 다른 일요일 두 날짜를 선택하세요.';
    get('submit').disabled=!valid;
    if (!valid) return;
    dates.forEach((date,i)=>{
      get('proof').append(evidence(date,samples[i]));
      get('choice').add(new Option(date,date));
    });
  }
  function openRecord(record) {
    const box=get('result');
    const reason=node('p',record.reason);reason.className='note';
    const details=node('details',''), grid=node('div','');grid.className='grid';
    record.dates.forEach((date,i)=>grid.append(evidence(date,record.samples[i])));
    details.append(node('summary','저장 당시의 선택 근거 보기'),node('p','공통 판단 시점: '+record.cutoff+' 시작 전'),grid);
    box.replaceChildren(node('h2','저장된 판단과 실제 관측'),node('p','선택한 행사일 '+record.choice),reason,
      node('h3','두 후보일의 실제 하차 인원과 날씨'),observations(record.actual),details);
    box.hidden=false;box.focus();
  }
  function history() {
    const list=get('saved');list.replaceChildren();
    try {
      const records=[];
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);
        if(key?.startsWith(prefix)) records.push(JSON.parse(localStorage.getItem(key)));
      }
      records.sort((a,b)=>b.time.localeCompare(a.time));
      for(const record of records) {
        const button=node('button',record.dates.join(' / ')+'  선택 '+record.choice+'  ('+new Date(record.time).toLocaleString('ko-KR')+')');
        button.onclick=()=>openRecord(record);list.append(button);
      }
      if(!records.length) list.textContent='아직 저장한 판단이 없습니다.';
    } catch {list.textContent='저장 기록을 읽을 수 없습니다.';}
  }
  for(const id of ['first','second']){
    for(const [date] of [...days].reverse()) get(id).add(new Option(date,date));
    get(id).addEventListener('change',reset);
  }
  if(days.length>1) get('first').selectedIndex=1;
  get('decision').onsubmit=event=>{
    event.preventDefault();
    const report=compare(),choice=get('choice').value,reason=get('reason').value.trim();
    if(report.dates[0]===report.dates[1] || !report.dates.includes(choice) || !reason){
      get('status').textContent='서로 다른 후보와 선택 이유를 확인하세요.';return;
    }
    const record={...report,choice,reason,time:new Date().toISOString(),actual:report.dates.map(d=>byDate.get(d))};
    try {localStorage.setItem(prefix+crypto.randomUUID(),JSON.stringify(record));}
    catch {get('status').textContent='저장하지 못했습니다. 입력은 유지됩니다. 브라우저 저장 공간을 확인하세요.';return;}
    history();openRecord(record);get('status').textContent='선택 이유와 근거를 저장했습니다.';
  };
  reset();history();
  if (!days.length) get('cutoff').textContent='일별 자료를 불러올 수 없습니다.';
  window.addEventListener('storage',event=>{if(!event.key||event.key.startsWith(prefix))history();});
})();
