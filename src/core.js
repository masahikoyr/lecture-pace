// SPDX-License-Identifier: Apache-2.0
'use strict';
const DAY=86400000;
const iso=n=>new Date(n*DAY).toISOString().slice(0,10);
function day(s){
  const n=Date.parse(s+'T00:00:00Z')/DAY;
  if(!/^\d{4}-\d\d-\d\d$/.test(s)||!Number.isInteger(n)||iso(n)!==s)throw Error('日付を確認してください。'+s);
  return n;
}
const sum=a=>a.reduce((s,v)=>s+v,0);
const ratio=(a,b)=>b>0?a/b:null;
const channels=['Organic Search','Paid Search','Organic Social','Paid Social','Direct','Referral','Unassigned'];
const platforms=new Map([['Google広告','Paid Search'],['X広告','Paid Social'],['Meta広告','Paid Social']]);
const fields={
 course_master:'course_id course_name landing_page term_id term_name recruitment_start recruitment_end course_start target_applications ad_budget_jpy',
 applications_daily:'date course_id term_id applications',
 ga4_daily:'date landingPage sessionDefaultChannelGroup sessions totalUsers newUsers engagedSessions keyEvents_form_start keyEvents_application_submit',
 ads_daily:'date platform campaign_name course_id term_id impressions clicks cost_jpy platform_conversions'
};
function parseCSV(text,key){
  let rows=[],row=[],s='',quoted=false,after=false;
  for(let i=0,t=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n';i<t.length;i++){
    const c=t[i];
    if(quoted){
      if(c!=='"')s+=c;
      else if(t[i+1]==='"'){s+='"';i++}
      else{quoted=false;after=true}
    }else if(c===','||c==='\n'){
      row.push(s.trim());s='';after=false;
      if(c==='\n'){if(row.length>1||row[0])rows.push(row);row=[]}
    }else if(c==='"'&&!s&&!after)quoted=true;
    else if(c==='"'||after)throw Error(key+' の引用符を確認してください');
    else s+=c;
  }
  const head=rows.shift()||[],cols=fields[key].split(' ');
  if(quoted||head.length!==cols.length||cols.some(k=>!head.includes(k)))throw Error(key+' の列名・引用符を確認してください');
  return rows.map((r,i)=>{
    if(r.length!==head.length||r.includes(''))throw Error(key+' '+(i+2)+'行目に空欄または列数の誤りがあります');
    return Object.fromEntries(head.map((k,j)=>[k,r[j]]));
  });
}
function num(v){
  if(!/^\d+$/.test(v)||!Number.isSafeInteger(+v))throw Error('0以上の整数を入力してください。'+v);
  return +v;
}
function indexData(raw){
  const terms=[],byId=new Map(),ga=new Map(),ads=new Map(),apps=new Map(),seen=new Set();
  let last=-Infinity,first=Infinity;
  function once(...key){
    const s=JSON.stringify(key);
    if(seen.has(s))throw Error('重複行があります。'+s);
    seen.add(s);
  }
  for(const r of raw.course_master){
    const {term_id:id,course_id:cid,course_name:name,landing_page:lp}=r;
    once('master',id);
    const start=day(r.recruitment_start),end=day(r.recruitment_end),goal=num(r.target_applications);
    num(r.ad_budget_jpy);day(r.course_start);
    if(!goal||end<start||end-start>3660||!id||!cid||!lp||!name)throw Error(id+' の募集期間・目標・必須欄を確認してください');
    if(terms.some(t=>t.lp===lp&&t.start<=end&&start<=t.end))throw Error(id+' と同じLPで募集期間が重複しています');
    const t={id,cid,name,lp,start,end,goal,len:end-start+1,budget:+r.ad_budget_jpy};
    terms.push(t);byId.set(id,t);
  }
  if(!terms.length)throw Error('マスタが空です');
  const pages=new Set(terms.map(t=>t.lp));
  for(const r of raw.ga4_daily){
    if(!/^\d{8}$/.test(r.date))throw Error('GA4の日付は8桁です');
    const d=day(r.date.replace(/(....)(..)(..)/,'$1-$2-$3')),lp=r.landingPage,ch=r.sessionDefaultChannelGroup;
    if(!pages.has(lp)||!channels.includes(ch))throw Error('未登録のLPまたはチャネル '+lp+' '+ch);
    once('ga',lp,d,ch);last=Math.max(last,d);first=Math.min(first,d);
    for(const c of ['totalUsers','newUsers','engagedSessions'])num(r[c]);
    ga.set(JSON.stringify([lp,d,ch]),[num(r.sessions),num(r.keyEvents_form_start),num(r.keyEvents_application_submit)]);
  }
  if(!ga.size)throw Error('GA4が空です');
  for(const key of ['ads_daily','applications_daily'])for(const r of raw[key]){
    const t=byId.get(r.term_id),d=day(r.date);
    if(!t||t.cid!==r.course_id||d<t.start||d>t.end||d>last)throw Error(key+' のIDまたは対象日が範囲外です。'+r.term_id+' '+r.date);
    if(key==='applications_daily'){
      once('app',t.id,d);apps.set(JSON.stringify([t.id,d]),num(r.applications));
    }else{
      once('ad',t.id,d,r.platform,r.campaign_name);
      const ch=platforms.get(r.platform);
      if(!ch)throw Error('未登録の広告媒体 '+r.platform);
      const k=JSON.stringify([t.id,d,ch]),a=ads.get(k)||[0,0,0,0];
      ['cost_jpy','impressions','clicks','platform_conversions'].forEach((c,i)=>a[i]+=num(r[c]));
      ads.set(k,a);
    }
  }
  for(const t of terms){
    t.values=Array.from({length:Math.max(0,Math.min(t.end,last)-t.start+1)},(_,i)=>apps.get(JSON.stringify([t.id,t.start+i]))??null);
  }
  return {terms,ga,ads,last,first};
}
function funnel(db,t,from,to,selection){
  const rows=[];
  for(let d=from;d<=to;d++){
    let s=0,f=0,u=0,cost=0,paid=0,imp=0,clicks=0,pc=0,adGap=false,observed=false,hasPaid=false;
    for(const ch of channels){
      const g=db.ga.get(JSON.stringify([t.lp,d,ch]));
      if(g)observed=true;
      if(selection&&selection!==ch)continue;
      const [x,y,z]=g||[0,0,0];s+=x;f+=y;u+=z;
      if(ch.startsWith('Paid ')){
        hasPaid=true;paid+=z;
        const a=db.ads.get(JSON.stringify([t.id,d,ch]));
        if(!a){adGap=true;continue}
        cost+=a[0];imp+=a[1];clicks+=a[2];pc+=a[3];
      }
    }
    rows.push({d,s,f,u,cost,paid,imp,clicks,pc,adGap,hasPaid,gaGap:!observed});
  }
  return rows;
}
function metrics(rows){
  const total=k=>sum(rows.map(r=>r[k])),s=total('s'),f=total('f'),u=total('u'),cost=total('cost'),paid=total('paid');
  const gaps=rows.filter(r=>r.adGap).length,missing=rows.filter(r=>r.gaGap).length;
  const hasPaid=rows.some(r=>r.hasPaid);
  return {s,f,u,cost,paid,gaps,missing,hasPaid,imp:total('imp'),clicks:total('clicks'),pc:total('pc'),
    cvr:missing?null:ratio(f,s),finish:missing?null:ratio(u,f),overall:missing?null:ratio(u,s),
    cpa:!hasPaid||missing||gaps||!cost?null:ratio(cost,paid)};
}
function paceStatus(t,cut){
  const vals=t.values.slice(0,Math.max(0,cut-t.start+1)),n=vals.length,gap=vals.includes(null);
  const actual=gap?null:sum(vals),plan=t.goal*n/t.len,remaining=t.len-n;
  const state=!n?'募集前':gap?'欠測':actual>=t.goal?'達成':!remaining?'未達':actual<plan?'遅れ':'順調';
  return {actual,plan,n,remaining,state,need:gap||!remaining?null:Math.ceil(Math.max(0,t.goal-actual)/remaining)};
}
function forecast(terms,t,n){
  const prefix=t.values.slice(0,n);
  if(!n||prefix.length!==n||prefix.includes(null))return null;
  const actual=sum(prefix),linear=Math.round(actual*t.len/n),shares=[];
  for(const h of terms){
    if(h.end>=t.start||h.values.length!==h.len||h.values.includes(null)||!sum(h.values))continue;
    const k=Math.max(1,Math.round(n*h.len/t.len));
    const share=sum(h.values.slice(0,k))/sum(h.values);
    if(share>0)shares.push(share);
  }
  shares.sort((a,b)=>a-b);
  const m=shares.length,median=m?(shares[Math.floor(m/2)]+shares[Math.floor((m-1)/2)])/2:null;
  return {linear,m,estimate:m?Math.round(actual/median):linear,median};
}
function backtest(terms,cut){
  const rows=[];
  for(const t of terms){
    if(t.end>cut||t.values.length!==t.len||t.values.includes(null)||!sum(t.values))continue;
    for(const fraction of [.25,.5,.75]){
      const n=Math.max(1,Math.round(t.len*fraction)),p=forecast(terms,t,n);
      if(p?.m&&n<t.len)rows.push({id:t.id,fraction,n,...p,truth:sum(t.values)});
    }
  }
  return rows;
}
function errors(rows,key){
  if(!rows.length)return null;
  const delta=rows.map(r=>Math.abs(r[key]-r.truth));
  return {mae:sum(delta)/rows.length,mape:sum(delta.map((v,i)=>v/rows[i].truth))/rows.length};
}
if(typeof module!=='undefined')module.exports={day,iso,channels,fields,parseCSV,indexData,funnel,metrics,paceStatus,forecast,backtest,errors};
