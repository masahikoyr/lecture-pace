// SPDX-License-Identifier: Apache-2.0
// Independently generated toy inputs. No imported observations.
function demoData(){
 const raw=Object.fromEntries(Object.keys(fields).map(k=>[k,[]]));
 let seed=42;
 const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 const stop=day('2025-06-15');
 for(let j=0;j<6;j++){
   const i=j%3,course_id='LAB'+i,landing_page='/studio/'+i,term_id='S'+(i+1)+'-'+(1+Math.floor(j/3));
   const start=day('2025-01-10')+Math.floor(j/3)*118+i*11,end=start+54;
   raw.course_master.push({course_id,course_name:['映像制作','情報デザイン','編集入門'][i],term_id,term_name:term_id,landing_page,recruitment_start:iso(start),recruitment_end:iso(end),course_start:iso(end+10),target_applications:[2200,1400,1700][i],ad_budget_jpy:800000});
   for(let d=start;d<=Math.min(stop,end);d++){
     let count=0;
     for(const ch of channels){
       const s=Math.round((40+rnd()*140)*(d-start<4||end-d<5?1.7:1)*(j===3?.72:1));
       const f=Math.round(s*(.1+rnd()*.18)*(j===3&&d>stop-7&&ch==='Paid Social'?.35:1)),u=Math.round(f*(.12+.13*rnd()));
       count+=u;
       raw.ga4_daily.push({date:iso(d).replaceAll('-',''),landingPage:landing_page,sessionDefaultChannelGroup:ch,sessions:s,totalUsers:s,newUsers:20,engagedSessions:f,keyEvents_form_start:f,keyEvents_application_submit:u});
       if(ch.startsWith('Paid '))raw.ads_daily.push({date:iso(d),course_id,term_id,platform:ch==='Paid Search'?'Google広告':'Meta広告',campaign_name:'体験',impressions:s*30,clicks:s,cost_jpy:s*45,platform_conversions:u+1});
     }
     raw.applications_daily.push({date:iso(d),course_id,term_id,applications:Math.round(count*1.13)});
   }
 }
 return raw;
}
if(typeof module!=='undefined')module.exports=demoData;
