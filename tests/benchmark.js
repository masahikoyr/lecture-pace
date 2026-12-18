// SPDX-License-Identifier: Apache-2.0
// Measure CPU-side work. Does not include disk, IndexedDB, paint or human effort.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8');
const view={addEventListener(){},classList:{toggle(){}}};
const ctx=vm.createContext({performance,console,document:{querySelector:()=>view,querySelectorAll:()=>[],addEventListener(){}},setTimeout(){},clearTimeout(){},structuredClone});
const names=Object.keys(require('../src/core').fields);
const source=Object.fromEntries(names.map(k=>[k,fs.readFileSync(path.join(process.argv[2],k+'.csv'),'utf8')]));
function scale(src,n){
 const out={};
 for(const k of names){
  const [head,...rows]=src[k].trim().split(/\r?\n/),keys=head.split(',');
  const lines=[head];
  for(let i=0;i<n;i++)for(const line of rows){
   if(line.includes('"'))throw Error('Scaling fixture expects simple unquoted CSV fields');
   lines.push(line.split(',').map((v,j)=>['course_id','term_id','landing_page','landingPage'].includes(keys[j])?i+'_'+v:v).join(','));
  }
  out[k]=lines.join('\n');
 }
 return out;
}
vm.runInContext(['core','demo','report','ui'].map(read).join('\n').split("\nstorage('get').then")[0],ctx);
for(const n of [1,5]){
 ctx.src=n===1?source:scale(source,n);
 vm.runInContext(`{
  const load=[],filter=[],update=[];
  for(let j=-3;j<30;j++){
   const start=performance.now();
   const rows=Object.fromEntries(Object.keys(fields).map(k=>[k,parseCSV(src[k],k)]));
   tab=0;activate(rows,false);
   const ms=performance.now()-start;
   const click=performance.now();
   tab=1;ch=channels[(j+7)%7];render();
   const delta=performance.now()-click;
   const refresh=performance.now();
   const next=Object.fromEntries(Object.keys(fields).map(k=>[k,parseCSV(src[k],k)]));
   indexData(next);tab=3;activate(next,false);
   const replace=performance.now()-refresh;
   if(j>=0){load.push(ms);filter.push(delta);update.push(replace)}
  }
  for(const samples of [load,filter,update]){
   samples.sort((a,b)=>a-b);
   console.log(db.terms.length,samples[14].toFixed(2),samples[28].toFixed(2),samples[29].toFixed(2));
  }
 }`,ctx);
}
