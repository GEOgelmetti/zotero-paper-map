const assert=require("node:assert/strict");
const {network,indexTags,layout}=require("../content/model.js");
for(const count of [1000,5000]) {
  const papers=Array.from({length:count},(_,i)=>({
    id:i,key:"p"+i,title:"Example "+i,authors:new Map(),related:new Set(),
    tags:["Study "+Math.floor(i/10)],annotations:[{tags:["Method "+(i%100)]}],notes:[]
  }));
  const start=performance.now();
  indexTags(papers,true,true);
  const net=network(papers,{blue:true,purple:true});
  layout(net.clusters,1.4);
  assert.ok(net.dense);
  assert.equal(net.edges.length,0);
  assert.equal(net.neighbors(papers[0]).length,9+count/100-1);
  assert.ok(papers.every(p=>Number.isFinite(p.x+p.y) && p.degree===papers[0].degree));
  assert.equal(new Set(papers.map(p=>[p.x,p.y].join(","))).size,count);
  console.log(count+" papers in "+Math.round(performance.now()-start)+" ms");
}
