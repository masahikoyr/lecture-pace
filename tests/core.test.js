// SPDX-License-Identifier: Apache-2.0
const test=require('node:test'),a=require('node:assert/strict');
const {day,iso,parseCSV,indexData,metrics,paceStatus,forecast,backtest,errors}=require('../src/core');
test('dates are checked in UTC',()=>{a.equal(iso(day('2024-02-29')+1),'2024-03-01');a.throws(()=>day('2025-02-29'))});
test('quoted CSV and BOM',()=>a.equal(parseCSV('\uFEFFdate,course_id,term_id,applications\r\n2024-01-01,"a,b",c,0','applications_daily')[0].course_id,'a,b'));
test('invalid schema',()=>a.throws(()=>parseCSV('a,b','ads_daily')));
const row={s:100,f:30,u:8,cost:300,paid:2,hasPaid:true};
test('weighted conversion and paid-only denominator',()=>{
 const m=metrics([row,{...row,s:200}]);a.equal(m.cvr,.2);a.equal(m.cpa,150);
});
test('unobserved cost and zero conversions do not imply free acquisitions',()=>{
 for(const patch of [{adGap:true},{paid:0},{gaGap:true},{cost:0},{hasPaid:false}])a.equal(metrics([{...row,...patch}]).cpa,null);
});
const t={id:'test',values:[1,2,2,5],start:10,end:13,len:4,goal:10};
test('daily plan, missing, elapsed days and end state',()=>{
 a.equal(paceStatus(t,9).state,'募集前');a.equal(paceStatus(t,11).need,4);a.equal(paceStatus(t,11).state,'遅れ');
 a.equal(paceStatus({...t,values:[1,null]},11).actual,null);a.equal(paceStatus(t,13).state,'達成');
});
const h={...t,start:1,end:4};
test('exclude unfinished terms and future values',()=>{
 const p=forecast([h,t,{...h,end:10}],t,2);
 a.equal(p.m,1);a.equal(p.estimate,10);
 a.deepEqual(p,forecast([h],{...t,values:[1,2,999,999]},2));a.equal(forecast([],t,2).estimate,6);
});
test('walk-forward scores only closed terms with history',()=>{
 a.equal(backtest([t,h],12).length,0);
 const b=backtest([t,h],13);a.equal(b.length,3);a.equal(errors(b,'estimate').mae,0);
});
test('duplicates rejected before aggregation',()=>{
 const master={term_id:'x',course_id:'y',landing_page:'/',course_name:'z',recruitment_start:'2024-01-01',recruitment_end:'2024-01-04',course_start:'2024-01-05',target_applications:10,ad_budget_jpy:0};
 a.throws(()=>indexData({course_master:[master,master]}),/重複/);
});
