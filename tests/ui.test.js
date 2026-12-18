// SPDX-License-Identifier: Apache-2.0
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8');
const view={addEventListener(){},classList:{toggle(){}}};
const context=vm.createContext({document:{querySelector:()=>view,querySelectorAll:()=>[],addEventListener(){}},setTimeout(){},clearTimeout(){},structuredClone});
vm.runInContext(['core','demo','report','ui'].map(read).join('\n').split("\nstorage('get').then")[0]+'\nactivate(demoData(),true);',context);
const run=s=>vm.runInContext(s,context);
test('all four views render, channel and dates can be filtered',()=>{
 for(const f of ['overview','analyze','predictions','manage'])a.ok(run(f+'()').length>1000);
 a.match(run("ch='Paid Search';from=to-6;mode='cpa';analyze()"),/7 日分/);
});
test('page labels escape untrusted input',()=>{
 a.ok(!run("current().name='<img onerror=1>';overview()").includes('<img'));
});
test('invalid replacement leaves previous data intact',()=>{
 const before=run('db.last');
 a.throws(()=>run("activate({...raw,ga4_daily:[]},false)"));
 a.equal(run('db.last'),before);
});
test('print output shares the five dashboard reports',()=>{
 const svg=run('weeklyReport()');
 a.equal((svg.match(/<svg/g)||[]).length,5);
 a.ok(!svg.includes('<img'));
});
test('demo, self-contained build and all script declarations load together',()=>{
 const html=fs.readFileSync(__dirname+'/../Pace.html','utf8');
 new vm.Script(html.split('<script>')[1].split('</script>')[0]);
 a.ok(!html.includes('src="http'));
});
