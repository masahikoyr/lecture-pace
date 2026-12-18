// SPDX-License-Identifier: Apache-2.0
// Usage: node report.js CSV_DIRECTORY OUTPUT_DIRECTORY [TERM_ID]
const fs=require('node:fs'),path=require('node:path');
const c=require('./src/core');
Object.assign(globalThis,c);
const report=require('./src/report');
const [folder,out,key,channel]=process.argv.slice(2);
if(!out)throw Error('Specify input and output directories');
const raw=Object.fromEntries(Object.keys(c.fields).map(k=>[k,c.parseCSV(fs.readFileSync(path.join(folder,k+'.csv'),'utf8'),k)]));
const db=c.indexData(raw);
const t=key?db.terms.find(h=>h.id===key):db.terms.find(h=>h.start<=db.last&&h.end>=db.last)||db.terms[0];
if(!t||t.start>db.last)throw Error('Choose a term that has already begun');
fs.mkdirSync(out,{recursive:true});
if(channel&&!c.channels.includes(channel))throw Error('Unknown channel');
for(let i=0;i<5;i++)fs.writeFileSync(path.join(out,'screen-'+i+'.svg'),report(db,t,db.last,i,channel),{flag:'wx'});
