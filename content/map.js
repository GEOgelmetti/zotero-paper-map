"use strict";
const $=id=>document.getElementById(id);
const [Z,host]=window.arguments||[];
const graph=createGraph($("map"),p=>choose(p),inspect);
const aside=document.querySelector("aside");
let papers=[],visible=[],selected,index,net,links=[],pair,tab="paper",version=0,query="",tag="";
function add(parent,name,text,cls,click) {
  const el=document.createElement(name);
  el.textContent=text;
  if(cls) el.className=cls;
  if(click) el.onclick=click;
  parent.append(el);
  return el;
}
function error(e) {
  $("status").textContent=e.message||String(e);
  Z?.logError(e);
}
window.reloadMap=async function() {
  const token=++version;
  $("refresh").disabled=true;
  $("status").textContent="Reading papers and annotations…";
  try {
    const pane=host.ZoteroPane;
    const library=Z.Libraries.get(pane.getSelectedLibraryID());
    if(!library.getDataLoaded("item")) await library.waitForDataLoad("item");
    const collection=pane.getSelectedCollection();
    const items=collection?collection.getChildItems():await Z.Items.getAll(library.libraryID,true);
    const results=[];
    for(const item of items) {
      if(item.deleted || item.parentID || !(item.isRegularItem() || item.isPDFAttachment())) continue;
      const p=await readPaper(Z,item);
      p.search=searchable(p);
      results.push(p);
      if(results.length%100===0) {
        $("status").textContent="Read "+results.length+" papers…";
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(token!==version) return;
    }
    $("scope").textContent=collection?collection.name:library.name;
    const id=pane.getSelectedItems()[0]?.id ?? selected?.id;
    papers=results.sort((a,b)=>a.title.localeCompare(b.title));
    selected=papers.find(p=>p.id===id);
    rebuild();
  } catch(e) {error(e);}
  finally {$("refresh").disabled=false;}
};
function rebuild() {
  index=indexTags(papers,$("red").checked,$("green").checked);
  const old=$("filter").value;
  $("filter").replaceChildren(new Option("All tags",""));
  for(const [k,v] of [...index].sort((a,b)=>b[1].papers.size-a[1].papers.size || a[0].localeCompare(b[0]))) {
    $("filter").add(new Option(v.tag+" ("+v.papers.size+")",k));
  }
  if(index.has(old)) $("filter").value=old;
  filter();
}
function filter() {
  query=keyOf($("search").value.trim());
  tag=$("filter").value;
  visible=papers.filter(p=>(!tag||p.sources.has(tag)) && (!query||p.search.includes(query)));
  net=network(visible,{blue:$("blue").checked,purple:$("purple").checked});
  graph.load(visible,net.clusters);
  if(!visible.includes(selected)) selected=visible.reduce((best,p)=>!best || p.degree>best.degree?p:best,null);
  $("count").textContent=visible.length+" of "+papers.length+" papers";
  $("list").replaceChildren();
  for(const p of visible) {
    p.row=add($("list"),"button",p.title,"row",()=>choose(p,true));
    add(p.row,"small",p.meta);
  }
  choose(selected,false,tag||query?"compare":"paper");
}
function choose(p,center=false,next="paper") {
  selected?.row?.classList.remove("active");
  selected=p;
  p?.row.classList.add("active");
  aside.hidden=true;
  $("browse").classList.remove("active");
  pair=null;
  links=p?net.neighbors(p):[];
  display(next,center);
}
function inspect(e) {
  pair=e;
  display("connection");
}
function display(next,center=false) {
  tab=next;
  $("connection").disabled=!pair;
  for(const id of ["paper","compare","connection"]) $(id).classList.toggle("active",id===tab);
  const active=tab==="connection"?pair:null;
  graph.show(selected,net.dense?links:net.edges,active,center);
  $("status").textContent=visible.length+(visible.length===1?" paper · ":" papers · ")
    +(net.dense?"Dense map · Selected paper’s links only":"Larger dots have more connections · Click a line to inspect");
  const root=$("details");
  pages.disconnect();
  root.replaceChildren();
  root.scrollTop=0;
  if(!selected) {
    add(root,"p",papers.length?"No matches. Clear the search or tag filter.":"Select a collection or library in Zotero, then refresh.");
    return;
  }
  if(active) connection(root,active);
  else if(tab==="compare") compare(root);
  else details(root,selected);
}
function chips(box,list,cls) {
  for(const t of list) add(box,"button",t,"tag "+cls,()=>{
    $("search").value="";
    if(!$(cls).checked) {$(cls).checked=true;rebuild();}
    $("filter").value=keyOf(t);
    filter();
  });
}
function noteCard(root,n) {
  const box=add(root,"div","","card red");
  const text=add(box,"p","Loading note…");
  chips(box,tags(n),"red");
  (async()=>{
    if(!n._loaded?.note) await n.loadDataType("note");
    const parsed=new DOMParser().parseFromString(n.getNote(),"text/html");
    for(const el of parsed.querySelectorAll("p,br,li,div,h1,h2,h3,tr")) el.append("\n");
    text.textContent=parsed.body.textContent.trim()||n.getNoteTitle();
  })().catch(error);
}
function marked(box,name,text) {
  const el=add(box,name,"");
  if(!query) {el.textContent=text;return;}
  const normalized=keyOf(text);
  let start=0,i;
  while((i=normalized.indexOf(query,start))!==-1) {
    el.append(text.slice(start,i));
    add(el,"mark",text.slice(i,i+query.length));
    start=i+query.length;
  }
  el.append(text.slice(start));
}
async function pageOf(a) {
  if(!a.item._loaded?.annotationDeferred) await a.item.loadDataType("annotationDeferred");
  if(a.item.annotationPageLabel) return a.item.annotationPageLabel;
  const i=JSON.parse(a.item.annotationPosition||"{}").pageIndex;
  return Number.isInteger(i)?String(i+1):"";
}
const pages=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries) if(isIntersecting) {
    pages.unobserve(target);
    target.loadPage();
  }
},{root:$("details"),rootMargin:"300px"});
function annotation(root,p,a) {
  const box=add(root,"div","","card green");
  const jump=add(box,"button","Open "+a.type+" ↗","link",()=>{
    host.focus();host.ZoteroPane.viewPDF(a.pdf,{annotationID:a.key}).catch(error);
  });
  let page;
  const load=()=>page??=pageOf(a);
  jump.loadPage=()=>load().then(label=>{if(label) jump.textContent="Page "+label+" ↗";}).catch(error);
  pages.observe(jump);
  if(a.quote||a.comment) {
    const copy=add(box,"button","Copy with citation","link",async()=>{
      try {
        const text=citation(p,a,await load());
        Z.Utilities.Internal.copyTextToClipboard(text);
        copy.textContent="Copied ✓";
        setTimeout(()=>copy.textContent="Copy with citation",1800);
      } catch(e) {error(e);}
    });
  }
  if(a.quote) marked(box,"blockquote",a.quote);
  if(a.comment) marked(box,"p",a.comment);
  chips(box,a.tags,"green");
}
function heading(root,p) {
  const row=add(root,"button",p.title,"row",()=>choose(p,true));
  add(row,"small",p.meta);
}
function details(root,p) {
  add(root,"h2",p.title);
  add(root,"small",[...p.authors.values(),p.year].filter(Boolean).join(" · ")||p.meta);
  add(root,"button","Show in Zotero ↗","link",()=>{
    host.focus();host.ZoteroPane.selectItem(p.id);
  });
  const red=add(root,"div","","red");
  add(red,"h3","Library tags & notes");
  chips(red,p.tags,"red");
  if(!p.tags.length&&!p.notes.length) add(red,"small","No library tags or notes");
  for(const n of p.notes) noteCard(red,n);
  add(root,"h3","PDF annotations · "+p.annotations.length,"green");
  for(const a of p.annotations) annotation(root,p,a);
  add(root,"h3","Connections · "+links.length);
  for(const e of links) {
    const row=add(root,"button",e.b.title,"row",()=>inspect(e));
    add(row,"small",[...e.tags.map(t=>index.get(t.key).tag),...e.authors,e.related&&"Related"].filter(Boolean).join(" · "));
  }
}
function compare(root) {
  add(root,"div","Across "+visible.length+(visible.length===1?" paper":" papers"),"label");
  add(root,"h2",tag?index.get(tag).tag:"All annotations");
  const count=add(root,"small","");
  if(tag||query) add(root,"button","Clear filters","link",()=>{
    $("filter").value=$("search").value="";filter();
  });
  let total=0;
  for(const p of visible) {
    const matches=p.annotations.filter(a=>
      (!tag||a.tags.some(t=>keyOf(t)===tag)) &&
      (!query||keyOf([a.quote,a.comment,...a.tags].join("\n")).includes(query)));
    if(!matches.length && !tag && !query) continue;
    heading(root,p);
    for(const a of matches) annotation(root,p,a);
    total+=matches.length;
    if(!matches.length) add(root,"small","Paper or library tag match only. Click the title for details.");
  }
  count.textContent=total+(total===1?" matching annotation":" matching annotations");
}
function connection(root,e) {
  add(root,"div","Connection details","label");
  add(root,"h2",e.tags.length+(e.tags.length===1?" shared tag":" shared tags"));
  if(e.authors.length) add(root,"p","Common authors · "+e.authors.join(", "),"blue");
  if(e.related) add(root,"p","Linked in Zotero Related Items","purple");
  if(e.tags.length) add(root,"p",e.tags.map(t=>index.get(t.key).tag).join(" · "));
  const keys=new Set(e.tags.map(t=>t.key));
  for(const p of [e.a,e.b]) {
    heading(root,p);
    if(!keys.size) continue;
    const matches=t=>keys.has(keyOf(t));
    if($("red").checked) {
      chips(root,p.tags.filter(matches),"red");
      for(const n of p.notes) if(tags(n).some(matches)) noteCard(root,n);
    }
    if($("green").checked) {
      for(const a of p.annotations) if(a.tags.some(matches)) annotation(root,p,a);
    }
  }
}
$("refresh").onclick=window.reloadMap;
let timer;
$("search").oninput=()=>{clearTimeout(timer);timer=setTimeout(filter,180);};
$("filter").onchange=filter;
for(const id of ["red","green","blue","purple"]) $(id).onchange=rebuild;
for(const id of ["paper","compare","connection"]) $(id).onclick=()=>display(id);
$("browse").onclick=()=>{
  aside.hidden=!aside.hidden;
  $("browse").classList.toggle("active",!aside.hidden);
};
$("fit").onclick=graph.fit;
$("plus").onclick=()=>graph.zoom(1.3);
$("minus").onclick=()=>graph.zoom(1/1.3);
if(Z) window.reloadMap();
