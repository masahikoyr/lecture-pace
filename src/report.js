// SPDX-License-Identifier: Apache-2.0
// These same view functions power both the interactive report and batch rendering.
function report(db,t,cut,page,channel=''){
 const teal='#00796b',ink='#15334a',muted='#536d80',red='#b43b26',blue='#4164a8';
 const x=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const n=v=>v==null?'—':Math.round(v).toLocaleString('ja-JP'),pct=v=>v==null?'—':(100*v).toFixed(2)+'%';
 let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 760" width="1200" height="760" font-family="Arial, Noto Sans CJK JP, sans-serif">';
 const rect=(a,b,w,h,c,r=0)=>s+='<rect x="'+a+'" y="'+b+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
 const txt=(a,b,v,size=18,c=ink,bold=false,anchor='start')=>s+='<text x="'+a+'" y="'+b+'" font-size="'+size+'" fill="'+c+'" font-weight="'+(bold?700:400)+'" text-anchor="'+anchor+'">'+x(v)+'</text>';
 const card=(i,k,v,note,color=ink)=>{
  const left=28+288*i;
  rect(left,104,276,120,'white',10);txt(left+19,135,k,17,muted);txt(left+19,178,v,33,color,true);txt(left+19,207,note,15,muted);
 };
 const line=(row,vals,positions,highlight=false)=>{
  const top=253+row*45;
  rect(45,top,1110,44,row===0?'#eaf0f5':highlight?'#e2f5ef':row%2?'#fff':'#f7f9fb',3);
  vals.forEach((v,i)=>txt(positions[i],top+29,v,row?18:16,row?(v==='遅れ'||v==='未達'||v==='欠測'?red:ink):muted,highlight||i===0,i?'end':'start'));
 };
 rect(0,0,1200,760,'#f1f5f8');rect(0,0,1200,78,ink);
 txt(32,50,'Pace',32,'#71e3c8',true);txt(156,49,['募集状況','チャネル分析','着地予測','データ点検','日別推移'][page],25,'white',true);
 txt(1165,48,'週次レポート　 /　 '+iso(cut),19,'#e6f4f3',false,'end');
 rect(28,240,1140,466,'white',12);
 const terms=db.terms,until=Math.min(t.end,cut);
 let foot='';
 if(page===0){
  const r=paceStatus(t,cut),p=forecast(terms,t,r.n);
  card(0,t.name.slice(0,10)+'　実績',n(r.actual)+' 件','目標 '+n(t.goal)+' 件');
  card(1,'達成率',pct(r.actual==null?null:r.actual/t.goal),'経過率 '+pct(r.n/t.len),r.state==='遅れ'?red:teal);
  card(2,'必要ペース',n(r.need)+' 件 / 日','残り '+r.remaining+' 日');
  card(3,r.remaining?'着地予測':'最終実績',n(p?.estimate)+' 件',r.remaining?(p?.m?'参照履歴 '+p.m+' 回':'日割り'):'募集終了');
  const pos=[60,372,510,642,782,951,1128];
  line(0,['募集回','状態','実績','目標','達成率','計画との差','残日数'],pos);
  const sorted=[t,...terms.filter(h=>h!==t).sort((a,b)=>b.start-a.start)];
  sorted.slice(0,9).forEach((h,i)=>{
   const {actual:a,state,plan,remaining}=paceStatus(h,cut);
   line(i+1,[h.id.slice(0,20),state,n(a),n(h.goal),pct(a==null?null:a/h.goal),n(a==null?null:a-plan),remaining],pos,h===t);
  });
  foot='申込システムの実数を集計。計画は開始・終了日を含む均等配分。選択回と直近の最大8回を表示。';
 }else if(page===1){
  const data=c=>metrics(funnel(db,t,t.start,until,c)),m=data('');
  card(0,'LP到達',n(m.s),'セッション数');card(1,'遷移CVR',pct(m.cvr),'フォーム遷移 '+n(m.f)+' 件',teal);
  card(2,'GA4完了',n(m.u)+' 件','遷移からの完了率 '+pct(m.finish));
  card(3,'観測CPA',m.cpa==null?'—':'¥'+n(m.cpa),'有料完了 '+n(m.paid)+' 件');
  const pos=[60,365,508,657,763,930,1134];
  line(0,['チャネル','LP到達','遷移','遷移CVR','完了','広告費（円）','観測CPA（円）'],pos);
  [...channels,''].forEach((c,i)=>{
   const v=data(c);
   line(i+1,[c||'全チャネル',n(v.s),n(v.f),pct(v.cvr),n(v.u),v.hasPaid?n(v.cost)+(v.gaps?'※':''):'—',n(v.cpa)],pos,!c);
  });
  txt(60,682,'遷移CVR ＝ 遷移 ÷ LP到達　　観測CPA ＝ 広告費 ÷ 有料流入のGA4完了　　※ 広告行なしの日を含む',16,muted);
  foot=t.id.slice(0,22)+'　 /　 '+iso(t.start)+' 〜 '+iso(until)+'　　　GA4完了数は申込システムの実数と異なります。';
 }else if(page===2){
  const b=backtest(terms,cut),a=errors(b,'linear'),h=errors(b,'estimate');
  card(0,'過去検証',b.length+' 点',new Set(b.map(r=>r.id)).size+' 募集回');
  card(1,'日割りの平均誤差率',pct(a?.mape),'基準モデル',blue);
  card(2,'履歴の平均誤差率',pct(h?.mape),'累計比率の中央値',teal);
  card(3,'履歴の平均絶対誤差',n(h?.mae)+' 件','日割り '+n(a?.mae)+' 件');
  const pos=[60,350,484,630,791,940,1134];
  line(0,['募集回','経過率','参照回数','最終実績','日割り予測','履歴予測','履歴の誤差率'],pos);
  b.slice(-9).forEach((r,i)=>line(i+1,[r.id.slice(0,20),pct(r.fraction),r.m,n(r.truth),n(r.linear),n(r.estimate),pct(Math.abs(r.estimate-r.truth)/r.truth)],pos));
  foot='開始前に終了した募集回だけを参照。絶対誤差率を検証点で単純平均。明細は末尾9点を表示。';
 }else if(page===4){
  const start=Math.max(t.start,until-13);
  const rows=funnel(db,t,start,until,channel),m=metrics(rows),vals=rows.map(r=>metrics([r]));
  const group=channel||'全チャネル';
  card(0,group,n(m.s)+' 件','LP到達');
  card(1,'遷移CVR',pct(m.cvr),'遷移 '+n(m.f)+' 件',teal);
  card(2,'GA4完了',n(m.u)+' 件','有料完了 '+n(m.paid)+' 件');
  card(3,'観測CPA',m.cpa==null?'—':'¥'+n(m.cpa),'期間合計から算出');
  for(const [i,key,title] of [[0,'s','LP到達'],[1,'cvr','遷移CVR (%)'],[2,'cpa','観測CPA (円)']]){
   const base=351+i*144,scale=key==='cvr'?100:1;
   const a=vals.map(v=>v[key]==null?null:v[key]*scale);
   const top=Math.ceil(Math.max(1,...a.filter(v=>v!=null)));
   txt(48,base-48,title,17,ink,true);
   txt(257,base-84,n(top),16,muted,false,'end');txt(257,base,'0',16,muted,false,'end');
   rect(273,base-90,854,1,'#d0dbe1');rect(273,base,854,1,'#d0dbe1');
   let prev='';
   a.forEach((v,j)=>{
    const cx=280+j*840/Math.max(1,a.length-1),cy=base-v/top*90;
    if(i===2)txt(cx,base+26,iso(rows[j].d).slice(5).replace('-','/'),14,muted,false,'middle');
    if(v==null){prev='';txt(cx,base-8,'—',13,muted,false,'middle');return}
    const color=[blue,teal,'#b2502c'][i];
    if(prev)s+='<path d="M'+prev+' L'+cx+' '+cy+'" stroke="'+color+'" stroke-width="3"/>';
    s+='<circle cx="'+cx+'" cy="'+cy+'" r="4" fill="'+color+'"/>';
    prev=cx+' '+cy;
   });
  }
  foot=t.id.slice(0,20)+'　 /　 '+group+'　 /　 '+iso(start)+' 〜 '+iso(until)+'　　分母ゼロまたは欠測などで算出できない日は線を切る。';
 }else{
  const issues=[];
  terms.forEach(h=>funnel(db,h,h.start,Math.min(cut,h.end),'').forEach(r=>{
   if(r.adGap||r.gaGap||h.values[r.d-h.start]==null)issues.push([h.id.slice(0,18),iso(r.d),r.adGap?'記録なし':'あり',r.gaGap?'記録なし':'あり',h.values[r.d-h.start]==null?'欠測':'あり']);
  }));
  card(0,'講座数',new Set(terms.map(h=>h.cid)).size,'募集回 '+terms.length+' 回');
  card(1,'要確認',issues.length+' 件','募集回 × 日付',issues.length?red:teal);
  card(2,'影響日数',new Set(issues.map(r=>r[1])).size+' 日','重複日を除外');
  card(3,'申込欠測',issues.filter(r=>r[4]==='欠測').length+' 件','申込システム');
  const pos=[60,440,689,899,1130];
  line(0,['募集回','日付','広告行','LP全体','本申込'],pos);
  issues.slice(0,8).forEach((r,i)=>line(i+1,r,pos));
  txt(60,681,'有料チャネルの広告行がない場合、休止か欠測かを確認するまで対象期間のCPAを保留します。',17,muted);
  foot='最大8件を表示。チャネル単体のGA4行なしは、ゼロセッションの可能性があるため欠測判定から除きます。';
 }
 txt(32,739,foot,16,muted);
 return s+'</svg>';
}
if(typeof module!=='undefined')module.exports=report;
