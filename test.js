const test = require("node:test");
const assert = require("node:assert/strict");
const {indexTags, shared, readPaper} = require("./content/model.js");
const tagged = (...names) => ({getTags:()=>names.map(tag=>({tag}))});
const paper = (red,green) => ({tags:red,notes:[],annotations:[{tags:green}]});
test("both layers, mixed matches, duplicates and filters",()=>{
  const a=paper(["Wind","both","flow"],["wake","both","wake"]);
  const b=paper(["wind","both"],["WAKE","both","flow"]);
  a.notes.push(tagged("Theory"));
  b.tags.push("theory");
  const pair=[a,b];
  assert.equal(indexTags(pair,true,true).get("wake").papers.size,2);
  assert.deepEqual(shared(a,b).map(t=>[t.key,t.left,t.right]),[
    ["wind",1,1],["both",3,3],["flow",1,2],["theory",1,1],["wake",2,2]
  ]);
  assert.equal(shared(a,b,"flow").length,1);
  indexTags(pair,false,true);
  assert.deepEqual(shared(a,b).map(t=>t.key),["wake","both"]);
  indexTags(pair,true,false);
  assert.deepEqual(shared(a,b).map(t=>t.key),["wind","both","theory"]);
});
test("keeps untagged comments and PDF keys across multiple attachments",async()=>{
  const pdf=id=>({id,isPDFAttachment:()=>true,getAnnotations:()=>[{
    key:"key"+id,annotationComment:"comment",...tagged(),_loaded:{annotation:true}
  }]});
  const p=await readPaper({Items:{get:ids=>ids.map(pdf)}},{
    getCreatorsJSON:()=>[],isAttachment:()=>false,getAttachments:()=>[1,2],getNotes:()=>[],
    getField:()=>"Paper",...tagged(" Wind ")
  });
  assert.deepEqual(p.tags,["Wind"]);
  assert.deepEqual(p.annotations.map(a=>[a.pdf,a.key,a.comment]),[[1,"key1","comment"],[2,"key2","comment"]]);
});

const {network,layout,linkBetween,citation,searchable}=require("./content/model.js");
function sample(id) {
  return {...paper(["wind"],["waves"]),id,key:"P"+id,authors:new Map([["r amiet","R Amiet"]]),
    related:new Set(),year:"1976",title:"Noise",meta:"Amiet · 1976"};
}
test("link type, strength, reverse related items and creator filters",()=>{
  const a=sample(1),b=sample(2);
  b.related.add(a.key);
  indexTags([a,b],true,true);
  const net=network([a,b],{blue:true,purple:true});
  assert.equal(net.edges.length,1);
  assert.deepEqual(net.edges[0].channels,["11","22","33","44"]);
  assert.deepEqual(net.neighbors(b)[0].authors,["R Amiet"]);
  indexTags([a,b],false,true);
  const simple=linkBetween(a,b,{});
  assert.deepEqual(simple.channels,["22"]);
  assert.ok(net.edges[0].width>simple.width);
});
test("dense graph keeps every paper, including isolated nodes",()=>{
  const nodes=Array.from({length:160},(_,i)=>sample(i));
  nodes.push({...sample(160),tags:[],annotations:[]});
  indexTags(nodes,true,true);
  const net=network(nodes,{});
  assert.ok(net.dense);
  assert.equal(net.neighbors(nodes[0]).length,159);
  layout(net.clusters,1);
  assert.equal(new Set(nodes.map(p=>[p.x,p.y].join(","))).size,161);
  assert.equal(net.clusters.length,2);
});
test("quote and personal comment are searchable and cited",()=>{
  const p=sample(1),a=p.annotations[0];
  Object.assign(a,{quote:"Airfoil",comment:"Check geometry"});
  assert.ok(searchable(p).includes("airfoil"));
  assert.ok(searchable(p).includes("check geometry"));
  assert.equal(citation(p,a,"387"),"“Airfoil”\nR Amiet · 1976 · Noise · p. 387\nComment: Check geometry");
});
test("dot size counts distinct neighbors and responds to enabled layers",()=>{
  const a=sample(1), b=sample(2), c=sample(3), d=sample(4);
  const items=[a,b,c,d];
  c.tags=[];c.annotations=[];d.tags=[];d.annotations=[];
  d.authors.clear();
  a.related.add(c.key);
  indexTags(items,true,true);
  const net=network(items,{blue:false,purple:true});
  assert.deepEqual(items.map(p=>p.degree),[2,1,1,0]);
  assert.ok(a.r>b.r && b.r===c.r && c.r>d.r);
  layout(net.clusters,1.3);
  const coords=items.map(p=>[p.x,p.y]);
  layout(net.clusters,1.3);
  assert.deepEqual(items.map(p=>[p.x,p.y]),coords);
  network(items,{blue:false,purple:false});
  assert.deepEqual(items.map(p=>p.degree),[1,1,0,0]);
});
