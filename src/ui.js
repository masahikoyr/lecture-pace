// SPDX-License-Identifier: Apache-2.0
'use strict';
const $=s=>document.querySelector(s),main=$('#main');
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const fmt=x=>x==null?'—':Math.round(x).toLocaleString('ja-JP'),pct=x=>x==null?'—':(100*x).toFixed(2)+'%',yen=x=>x==null?'—':'¥'+fmt(x);
const tile=(name,v,note,cls='')=>`<div class="tile"><p>${name}</p><div class="value ${cls}">${v}</div><small>${note}</small></div>`;
const table=(headers,rows)=>`<div class="scroll"><table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr class="'+(r.selected?'selected':'')+'">'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
const options=(pairs,v)=>pairs.map(([k,l])=>`<option value="${esc(k)}" ${k===v?'selected':''}>${esc(l)}</option>`).join('');
const tag=state=>`<span class="tag ${['遅れ','未達','欠測'].includes(state)?'bad':['順調','達成'].includes(state)?'ok':''}">${state}</span>`;
const title=(h,s,controls='')=>`<div class="title row"><div><h1>${h}</h1><p class="sub">${s}</p></div>${controls}</div>`;
const panel=(h,content)=>`<section class="panel"><h2>${h}</h2>${content}</section>`;
const label=t=>esc(t.name)+'　'+esc(t.id);
let db,raw,cut,id,tab=0,ch='',from,to,mode='s',sample=true,timer;
function message(s){$('#msg').hidden=false;$('#msg').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#msg').hidden=true,5500)}
function current(){return db.terms.find(t=>t.id===id)}
function choose(key){
  const t=db.terms.find(t=>t.id===key)||db.terms.find(t=>t.start<=cut&&cut<=t.end)||db.terms[0];
  id=t.id;from=t.start;to=Math.min(cut,t.end);
}
function activate(data,demo,keep=false){
  const next=indexData(data);
  db=next;raw=data;sample=demo;cut=db.last;ch='';mode='s';choose(keep?id:null);render();
}
function chart(sets,labels,unit='',height=210){
  const W=680,H=height,L=73,T=15,B=H-29,R=W-22,n=labels.length;
  const max=Math.max(1,...sets.flatMap(s=>s[1].filter(v=>v!=null)));
  const step=10**Math.floor(Math.log10(max/4)),high=Math.ceil(max/4/step)*step*4;
  const x=i=>L+(R-L)*i/Math.max(1,n-1),y=v=>B-v/high*(B-T);
  let out='<div class="legend">'+sets.map(([name,_,c])=>`<span><i class="dot" style="background:${c}"></i>${name}</span>`).join('')+'</div>';
  out+=`<div class="scroll"><svg class="chart" viewBox="0 0 ${W} ${H}" font-size="12" fill="#52697d" role="img" aria-label="${sets.map(s=>s[0]).join('、')}の推移">`;
  for(let i=0;i<=4;i++){
    const v=i*high/4;
    out+=`<path d="M${L} ${y(v)}H${R}" stroke="#dfe8ec"/><text x="${L-9}" y="${y(v)+4}" text-anchor="end">${+v.toFixed(2)}${unit}</text>`;
  }
  for(const i of new Set(Array.from({length:Math.min(6,n)},(_,i)=>Math.round((n-1)*i/Math.max(1,Math.min(5,n-1)))))){
    out+=`<text x="${x(i)}" y="${B+20}" text-anchor="middle">${labels[i]}</text>`;
  }
  for(const [name,vs,c,dashed] of sets){
    const path=vs.map((v,i)=>v==null?'':(i&&vs[i-1]!=null?'L':'M')+x(i)+' '+y(v)).join(' ');
    out+=`<path d="${path}" stroke="${c}" stroke-width="2.8" fill="none" stroke-linejoin="round" ${dashed?'stroke-dasharray="6 5"':''}/>`;
    vs.forEach((v,i)=>{if(v!=null)out+=`<circle cx="${x(i)}" cy="${y(v)}" r="${i===vs.length-1||n<=12?4:1.8}" fill="${c}"><title>${labels[i]}　${name}　${+v.toFixed(2)}${unit}</title></circle>`});
  }
  return out+'</svg></div>';
}
function selectTerm(){return '<select aria-label="募集回" id="term">'+options(db.terms.map(t=>[t.id,t.name+'　'+t.id]),id)+'</select>'}
function cumulative(t,n){
  let v=0;
  return t.values.slice(0,n).map(x=>v=x==null||v==null?null:v+x);
}
function overview(){
  const all=db.terms.map(t=>({t,...paceStatus(t,cut)})).sort((a,b)=>(a.state==='遅れ'?-1:a.remaining?0:1)-(b.state==='遅れ'?-1:b.remaining?0:1));
  const live=all.filter(r=>r.n&&r.remaining),lag=live.filter(r=>r.state==='遅れ'),valid=live.every(r=>r.actual!=null);
  const total=valid?sum(live.map(r=>r.actual)):null,goal=sum(live.map(r=>r.t.goal));
  const date=`<label>集計基準日<input id="cut" type="date" min="${iso(db.first)}" max="${iso(db.last)}" value="${iso(cut)}"></label>`;
  let s=title('募集状況','申込システムの確定件数で、確認が必要な講座を見つけます。',date);
  s+='<div class="tiles">'+tile('募集中',fmt(live.length)+'<small>回</small>','全 '+all.length+' 募集回のうち')+tile('本申込の累計',fmt(total)+'<small>件</small>','募集中の目標 '+fmt(goal)+' 件')+tile('目標達成率',pct(total==null?null:ratio(total,goal)),'募集中の実績合計 ÷ 目標合計')+tile('ペース遅れ',lag.length+'<small>回</small>',lag.map(r=>esc(r.t.name)).join('、')||'遅れなし',lag.length?'bad':'ok')+'</div>';
  const t=current(),r=all.find(x=>x.t===t),prev=db.terms.filter(h=>h.cid===t.cid&&h.end<t.start).sort((a,b)=>b.end-a.end)[0];
  let line='募集開始前です。';
  if(r.n){
    const sets=[['本申込累計',cumulative(t,r.n),'#087e70'],['日割り計画',Array.from({length:t.len},(_,i)=>t.goal*(i+1)/t.len),'#8195ad',true]];
    if(prev)sets.push(['前回累計',cumulative(prev,Math.min(t.len,r.n)),'#476aca']);
    line=chart(sets,Array.from({length:t.len},(_,i)=>(i+1)+'日'));
  }
  const p=forecast(db.terms,t,r.n),last7=t.values.slice(0,r.n).slice(-7);
  const k=prev?Math.min(prev.len,r.n):0;
  const compare=prev&&k?`<p class="line">開始から${k}日間の比較</p>今回 ${fmt(paceStatus(t,t.start+k-1).actual)} 件 ／ 前回 ${fmt(paceStatus(prev,prev.start+k-1).actual)} 件（${esc(prev.id)}）`:'<p class="line">同一講座の前回実績なし</p>';
  s+='<div class="split" style="margin-top:16px">'+panel('<div class="row">申込ペース'+selectTerm()+'</div>',line)+panel(label(t)+'　'+tag(r.state),
    `<p class="sub">${iso(t.start)} 〜 ${iso(t.end)}　残り ${r.remaining} 日</p>
    <div class="line row"><p>目標までの必要件数</p><h2>${fmt(r.need)} 件 / 日</h2></div>
    <div class="row"><p>直近 ${last7.length} 日の平均</p><h2>${fmt(last7.includes(null)?null:ratio(sum(last7),last7.length))} 件 / 日</h2></div>
    <div class="row"><p>${r.remaining?'着地予測':'最終実績'}</p><h2>${fmt(p?.estimate)} 件</h2></div>${compare}
    <button class="primary" style="margin-top:15px" data-tab="1">チャネル別に確認　→</button>` )+'</div>';
  s+=panel('募集回一覧　<span class="muted note">講座名を選ぶと上のグラフが切り替わります</span>',table(['講座 / 募集回','状態','実績','目標','目標までの不足','達成率','計画との差','残日数'],all.map(x=>{
    const a=x.actual,g=x.t.goal,rate=a==null?null:a/g;
    const row=[`<button class="link" data-id="${esc(x.t.id)}">${label(x.t)}</button>`,tag(x.state),fmt(a),fmt(g),fmt(a==null?null:Math.max(0,g-a)),`<span class="track"><i style="width:${Math.min(100,rate*100)}%"></i><b style="left:${100*x.n/x.t.len}%"></b></span>${pct(rate)}`,`<strong class="${a!=null&&a<x.plan?'bad':'ok'}">${fmt(a==null?null:a-x.plan)}</strong>`,x.remaining];row.selected=x.t===t;return row;
  }))+'<p class="note">実績 ÷ 目標が達成率。縦線は開始日と終了日を含む経過日数 ÷ 募集日数です。募集中は実績が日割り計画を下回ると「遅れ」。日々の不足を早く把握するための目安で、締切前の伸びは着地予測で補います。残日数は募集期間内の未経過日数です。</p>');
  return s;
}
const headers=['LP到達','遷移','遷移CVR','完了¹','遷移→完了','LP→完了','広告費','観測CPA'];
function cells(m){return [fmt(m.s),fmt(m.f),pct(m.cvr),fmt(m.u),pct(m.finish),pct(m.overall),m.hasPaid?yen(m.cost)+(m.gaps?' ※':''):'—',yen(m.cpa)]}
function analyze(){
  const t=current(),end=Math.min(t.end,cut);
  let s=title('チャネル分析','募集期間内のGA4と広告実績を表示します。基準日 '+iso(cut),selectTerm());
  if(end<t.start)return s+panel('募集開始前','募集状況で基準日を変更してください。');
  const dates=k=>`<input type="date" id="${k}" min="${iso(t.start)}" max="${iso(end)}" value="${iso(k==='from'?from:to)}">`;
  s+=`<div class="panel filters"><label>流入チャネル<select id="ch">${options([['','全チャネル'],...channels.map(c=>[c,c])],ch)}</select></label><label>開始日${dates('from')}</label><label>終了日${dates('to')}</label><button id="week">直近7日</button><button id="full">全期間</button></div>`;
  const rows=funnel(db,t,from,to,ch),m=metrics(rows),daily=rows.map(r=>metrics([r]));
  if(m.gaps||m.missing)s+=`<div class="info warn">広告行なし ${m.gaps} 日 ／ LP全体の記録なし ${m.missing} 日。※は確認できた費用のみ。欠測を含む指標は「—」。日別表で確認してください。</div>`;
  s+='<div class="tiles">'+tile('LP到達',fmt(m.s),'セッション数')+tile('遷移CVR',pct(m.cvr),'フォーム遷移 '+fmt(m.f)+' 件 ÷ LP到達')+tile('完了¹',fmt(m.u)+'<small>件</small>','完了 ÷ 遷移　'+pct(m.finish))+tile('観測CPA',yen(m.cpa),m.hasPaid?'広告費 '+yen(m.cost)+' ÷ 有料完了 '+fmt(m.paid)+' 件':'無料流入は対象外')+'</div>';
  const modes={s:'LP到達',cvr:'遷移CVR',cpa:'観測CPA',f:'フォーム遷移',u:'完了¹',finish:'遷移→完了',overall:'LP→完了'};
  const isPct=['cvr','finish','overall'].includes(mode);
  const data=daily.map(v=>v[mode]==null?null:v[mode]*(isPct?100:1));
  const plot=data.some(v=>v!=null)?chart([[modes[mode]+(mode==='cpa'?'（円）':''),data,'#087e70']],rows.map(r=>iso(r.d).slice(5).replace('-','/')),isPct?'%':'',193):'<p class="info">この条件では算出できません。</p>';
  const weekly=(x)=>metrics(funnel(db,t,to-x-6,to-x,ch));
  let delta='終了日までに14日分の履歴があると前週と比較できます。';
  if(to-t.start>=13){
    const a=weekly(0),b=weekly(7);
    delta='終了日までの7日間と前の7日間を比較<br>遷移CVR　'+pct(b.cvr)+' → '+pct(a.cvr)+'<br>観測CPA　'+yen(b.cpa)+' → '+yen(a.cpa);
    if(b.cvr&&a.cvr!=null&&a.cvr<.8*b.cvr)delta+='<br><strong class="bad">CVRが2割超低下。遷移先を確認</strong>';
    if(b.cpa&&a.cpa!=null&&a.cpa>1.2*b.cpa)delta+='<br><strong class="bad">CPAが2割超上昇。費用内訳を確認</strong>';
  }
  s+='<div class="split" style="margin-top:16px">'+panel('<div class="row">日別推移<select id="mode" aria-label="指標">'+options(Object.entries(modes),mode)+'</select></div>',plot)+panel('計測の範囲',`<p class="sub">¹ 完了はGA4で観測した本申込です。計測漏れがあるため、進捗には申込システムの実数を使います。</p><p class="line">観測CPA ＝ 広告費 ÷ 有料流入のGA4完了数。媒体間で定義を揃えるため、媒体の報告CVは使いません。ゼロ分母は「—」。</p><div class="info">${delta}</div>`)+'</div>';
  s+=panel('チャネル別ファネル　<span class="note muted">選択期間・全チャネル比較</span>',table(['流入元',...headers],channels.map(c=>{
    const r=[`<button class="link" data-ch="${c}">${c}</button>`,...cells(metrics(funnel(db,t,from,to,c)))];r.selected=ch===c;return r;
  }))+'<p>選択中の広告実績　表示 '+fmt(m.imp)+' 回　／　クリック '+fmt(m.clicks)+' 件　／　媒体報告CV '+fmt(m.pc)+' 件</p>');
  return s+panel('日別明細　'+esc(ch||'全チャネル'),'<details><summary>'+rows.length+' 日分を表示</summary>'+table(['日付',...headers],daily.map((v,i)=>[iso(rows[i].d)+(v.gaps?' ※':'')+(v.missing?' 欠測':''),...cells(v)]))+'</details>');
}
function predictions(){
  const b=backtest(db.terms,cut),a=errors(b,'linear'),h=errors(b,'estimate');
  const active=db.terms.filter(t=>t.start<=cut&&t.end>cut);
  let s=title('着地予測','募集開始前に終了した回から申込の伸び方を学習し、単純な日割りと比較します。','基準日　'+iso(cut));
  s+=panel('募集中の見込み',active.length?table(['募集回','実績','経過日数','参照回数','日割り予測','履歴予測','目標','履歴予測 − 目標'],active.map(t=>{
    const r=paceStatus(t,cut),p=forecast(db.terms,t,r.n);
    return [label(t),fmt(r.actual),r.n+' / '+t.len,fmt(p?.m),fmt(p?.linear),p?.m?fmt(p.estimate):'—',fmt(t.goal),p?.m?'<b class="'+(p.estimate<t.goal?'bad':'ok')+'">'+fmt(p.estimate-t.goal)+'</b>':'—'];
  }))+'<p>現在の累計 ÷ 過去の同じ経過割合での累計比率の中央値。参照できる回がなければ募集状況では日割りを採用します。</p>':'募集中の回はありません。');
  if(!b.length)return s+panel('過去検証','履歴を持つ募集回の終了後に評価できます。');
  s+='<div class="tiles">'+tile('検証点',b.length+'<small>点</small>',new Set(b.map(r=>r.id)).size+' 募集回の途中で予測')+tile('日割りの平均誤差率',pct(a.mape),'基準モデル')+tile('履歴の平均誤差率',pct(h.mape),'過去の累計比率を使用','ok')+tile('履歴の平均絶対誤差',fmt(h.mae)+'<small>件</small>','日割り '+fmt(a.mae)+' 件')+'</div>';
  return s+panel('終了回での検証　<span class="muted note">各時点より後の対象回の実績は答え合わせにのみ使用</span>',table(['募集回','経過率','日数','参照回数','最終実績','日割り予測','履歴予測','履歴の絶対誤差率'],b.map(r=>[esc(r.id),r.fraction*100+'%',r.n,r.m,fmt(r.truth),fmt(r.linear),fmt(r.estimate),pct(Math.abs(r.estimate-r.truth)/r.truth)]))+
  '<p>各回の25・50・75%時点を四捨五入。平均誤差率は |予測 − 実績| ÷ 実績 の平均。参照履歴なし、実績ゼロ、申込欠測の回は除外。各時点は独立標本ではなく、他講座への適用には追加検証が必要です。</p>');
}
const labels=['講座ID','講座名','LPパス','募集回ID','募集回名','募集開始','募集終了','開講日','目標申込数','広告予算（円）'];
function manage(){
  const gaps=db.terms.flatMap(t=>funnel(db,t,t.start,Math.min(t.end,db.last),'').filter(r=>r.adGap||r.gaGap||t.values[r.d-t.start]==null).map(r=>[label(t),iso(r.d),[r.adGap?'広告行なし（休止含む）':'',r.gaGap?'LP全体の記録なし':'',t.values[r.d-t.start]==null?'申込欠測':''].filter(Boolean).join('、')]));
  return title('データ管理','ブラウザに保存するのは直近の1組です。元のCSVは別途保管してください。')+
    panel('4種類のCSVをまとめて更新',`<p class="sub">同じ締め日の全期間ファイルを4つ選択します。検証に成功すると現在のデータを一括で置き換えます。画面で変更したマスタは書き出して次回も使用してください。</p>
    <div class="filters line"><label>CSVファイル（複数選択）<input id="files" type="file" multiple accept=".csv"></label><button class="primary" id="update">検証して反映</button><button id="export">マスタを書き出す</button><button id="reset">保存分を消去してデモに戻す</button></div>
    <div class="tiles line">${Object.keys(fields).map((k,i)=>tile(['講座目標','申込実績','流入・キーイベント','広告実績'][i],fmt(raw[k].length)+'<small>行</small>',k+'.csv')).join('')}</div>`) +
    panel('データ点検　'+gaps.length+' 件',gaps.length?table(['募集回','日付','要確認の項目'],gaps)+'<p>記録のない項目があります。出稿休止かデータ取得漏れかを元の記録で確認してください。</p>':'欠測の疑いはありません。')+
    panel('目標の変更',`<div class="filters"><label>募集回${selectTerm()}</label><label>新しい目標申込数<input id="goal" type="number" min="1" value="${current().goal}"></label><button id="saveGoal">変更を保存</button></div>`)+
    panel('募集回の追加',`<form id="add"><div class="formgrid">${fields.course_master.split(' ').map((k,i)=>`<label>${labels[i]}<input name="${k}" required maxlength="100" type="${i<5?'text':i<8?'date':'number'}" ${i>=8?'min="'+(i===8?1:0)+'"':''}></label>`).join('')}</div><button class="primary" style="margin-top:12px">募集回を追加</button></form>`);
}
function render(){
  $('#source').className=sample?'demo':'';
  $('#source').textContent=(sample?'●　デモデータ':'●　CSV取込済み')+'　'+iso(db.last);
  document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('on',tab===i));
  main.innerHTML=[overview,analyze,predictions,manage,weeklyReport][tab]();
}
function storage(action,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('lecture-pace-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('data');
    req.onerror=()=>reject(Error('ブラウザの保存機能を確認してください'));
    req.onsuccess=()=>{
      const base=req.result,tx=base.transaction('data',action==='get'?'readonly':'readwrite'),store=tx.objectStore('data');
      const job=action==='put'?store.put(value,'latest'):store[action]('latest');
      tx.oncomplete=()=>{base.close();resolve(job.result)};
      tx.onabort=()=>{base.close();reject(Error('保存失敗。空き容量を確認してください'))};
    };
  });
}
async function apply(data,demo,keep){
  indexData(data);
  await storage('put',{data,demo});
  activate(data,demo,keep);
  message('検証が完了し、保存しました。');
}
async function upload(){
  const files=Array.from($('#files').files),data={};
  if(files.length!==4)throw Error('4種類のCSVをまとめて選んでください');
  for(const k of Object.keys(fields)){
    const file=files.find(f=>f.name===k+'.csv');
    if(!file)throw Error(k+'.csv がありません');
    if(file.size>25000000)throw Error('1ファイル25MB以内にしてください');
    data[k]=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()),k);
  }
  if(!sample&&!confirm('保存済みのデータをすべて置き換えますか？'))return;
  await apply(data,false,false);
}
function download(){
  const cols=fields.course_master.split(' ');
  const q=v=>{if(/^[=+@\-\t\r]/.test(v))throw Error('表計算ソフトで式になる値があるため出力を停止しました');return '"'+String(v).replaceAll('"','""')+'"'};
  const csv=[cols.join(','),...raw.course_master.map(r=>cols.map(k=>q(r[k])).join(','))].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='course_master.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b)return;
  try{
    if(b.dataset.tab!=null){tab=+b.dataset.tab;render();scrollTo(0,0)}
    if(b.dataset.id){choose(b.dataset.id);render();scrollTo(0,0)}
    if(b.dataset.ch){ch=b.dataset.ch;render();scrollTo(0,0)}
    if(b.id==='week'||b.id==='full'){to=Math.min(cut,current().end);from=b.id==='week'?Math.max(current().start,to-6):current().start;render()}
    if(b.id==='update'){b.disabled=true;await upload()}
    if(b.id==='saveGoal'){
      const data=structuredClone(raw);
      data.course_master.find(r=>r.term_id===id).target_applications=num($('#goal').value);
      await apply(data,sample,true);
    }
    if(b.id==='export')download();
    if(b.id==='reset'&&confirm('このブラウザの保存データを消去しますか？')){await storage('delete');activate(demoData(),true)}
  }catch(err){message(err.message)}finally{b.disabled=false}
});
main.addEventListener('change',e=>{
  const el=e.target,k=el.id,v=el.value;
  if(!['cut','term','ch','from','to','mode'].includes(k))return;
  if(!el.checkValidity()||(!v&&k!=='ch')){message('有効な範囲を選んでください');render();return}
  if(k==='cut'){cut=day(v);choose(null)}
  if(k==='term')choose(v);
  if(k==='ch')ch=v;
  if(k==='mode')mode=v;
  if(k==='from')from=day(v);
  if(k==='to')to=day(v);
  if(from>to&&['from','to'].includes(k)){if(k==='from')to=from;else from=to}
  render();
});
main.addEventListener('submit',async e=>{
  e.preventDefault();
  try{
    const r=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]));
    if(Object.values(r).some(v=>!v))throw Error('空欄があります');
    await apply({...raw,course_master:[...raw.course_master,r]},sample,true);
    choose(r.term_id);render();
  }catch(err){message(err.message)}
});
function weeklyReport(){
 return title('週次レポート','日別推移は指定チャネルの最終14日間。ファネルは募集開始から基準日までの全チャネルです。',selectTerm()+'<select id="ch" aria-label="流入元">'+options([['','全チャネル'],...channels.map(c=>[c,c])],ch)+'</select>')+
 [0,1,4,2,3].map(i=>'<div class="sheet">'+report(db,current(),cut,i,ch)+'</div>').join('');
}
storage('get').then(saved=>saved?activate(saved.data,saved.demo):activate(demoData(),true)).catch(err=>{activate(demoData(),true);message('保存分を読み込めません。デモを表示しています。'+err.message)});
