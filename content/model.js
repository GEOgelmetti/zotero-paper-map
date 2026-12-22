function tags(item) {
  return [...new Set(item.getTags().map(t => t.tag.trim()).filter(Boolean))];
}

async function readPaper(Z, item) {
  const standalone = item.isAttachment();
  const pdfs = standalone ? [item] : Z.Items.get(item.getAttachments()).filter(a => a.isPDFAttachment());
  const notes = Z.Items.get(item.getNotes());
  const authors = new Map();
  for (const c of item.getCreatorsJSON()) {
    if (c.creatorType !== "author") continue;
    const name = (c.name || [c.firstName,c.lastName].filter(Boolean).join(" ")).trim().replace(/\s+/g," ");
    if (name) authors.set(keyOf(name),name);
  }
  const annotations = [];
  for (const pdf of pdfs) {
    for (const a of pdf.getAnnotations()) {
      if (!a._loaded?.annotation) await a.loadDataType("annotation");
      annotations.push({
        pdf: pdf.id, key: a.key, item: a,
        quote: a.annotationText, comment: a.annotationComment, type: a.annotationType,
        tags: tags(a)
      });
    }
  }
  return {
    authors, related:new Set(item.relatedItems), key:item.key, year:item.getField("year"),
    id: item.id, title: item.getField("title") || item.getDisplayTitle() || "Untitled",
    meta: [item.getField("firstCreator"), item.getField("year")].filter(Boolean).join(" · "),
    tags: tags(item), notes, annotations
  };
}

function keyOf(tag) {
  return tag.normalize("NFC").toLowerCase();
}

function indexTags(papers, red, green) {
  const index = new Map();
  for (const p of papers) {
    p.sources = new Map();
    function add(tag, source) {
      const key = keyOf(tag);
      if (!index.has(key)) index.set(key, {tag, papers: new Set()});
      index.get(key).papers.add(p);
      p.sources.set(key, (p.sources.get(key) || 0) | source);
    }
    if (red) {
      p.tags.forEach(t => add(t, 1));
      p.notes.forEach(n => tags(n).forEach(t => add(t, 1)));
    }
    if (green) p.annotations.forEach(a => a.tags.forEach(t => add(t, 2)));
  }
  return index;
}

function shared(a, b, only) {
  const matches = [];
  for (const [key, left] of a.sources) {
    if (only && key !== only) continue;
    const right = b.sources.get(key);
    if (right) matches.push({key, left, right});
  }
  return matches;
}


function citation(p,a,page) {
  const who = [...p.authors.values()].join(", ") || (p.meta!==p.year && p.meta?.split(" · ")[0]) || "Unknown author";
  const ref = [who, p.year || "n.d.", p.title, page && "p. "+page].filter(Boolean).join(" · ");
  return [a.quote && "“"+a.quote+"”", ref, a.comment && "Comment: "+a.comment].filter(Boolean).join("\n");
}

function searchable(p) {
  return keyOf([p.title,p.meta,...p.authors.values(),...p.tags,...p.notes.flatMap(tags),
    ...p.annotations.flatMap(a=>[a.quote,a.comment,...a.tags])].join("\n"));
}

function linkBetween(a,b,options) {
  const tags = shared(a,b);
  const authors = options.blue ? [...a.authors].filter(([k])=>b.authors.has(k)).map(([,v])=>v) : [];
  const related = options.purple && (a.related.has(b.key) || b.related.has(a.key));
  const channels = new Set();
  for (const {left,right} of tags) {
    if (left & right & 1) channels.add("11");
    if (left & right & 2) channels.add("22");
    if (!(left & right)) channels.add(""+left+right);
  }
  if (authors.length) channels.add("33");
  if (related) channels.add("44");
  return {a,b,tags,authors,related,channels:[...channels],width:1.75+1.55*Math.log2(Math.max(1,tags.length))};
}

// Index memberships once. Very common tags can otherwise create millions of pairs.
function network(nodes,options) {
  const byKey = new Map(nodes.map(p=>[p.key,p]));
  const buckets = new Map();
  function join(id,label,p) {
    if (!buckets.has(id)) buckets.set(id,{label,members:new Set()});
    const group=buckets.get(id);
    group.members.add(p);
    p.groups.add(group);
  }
  for (const p of nodes) p.groups=new Set();
  for (const p of nodes) {
    for (const k of p.sources.keys()) join("t"+k,k,p);
    if (options.blue) for (const [k,name] of p.authors) join("a"+k,name,p);
    if (options.purple) for (const k of p.related) {
      const other=byKey.get(k);
      if (!other || other===p) continue;
      const id="r"+[p.key,k].sort().join("/");
      for (const item of [p,other]) join(id,"Related",item);
    }
  }
  const groups=[...buckets.values()].filter(g=>g.members.size>1);
  function adjacent(p) {
    const others=new Set();
    for (const g of p.groups) for (const q of g.members) if (p!==q) others.add(q);
    return others;
  }
  function neighbors(p) {
    return [...adjacent(p)].map(q=>linkBetween(p,q,options)).sort((a,b)=>b.tags.length-a.tags.length);
  }
  const dense=groups.reduce((sum,g)=>sum+g.members.size*(g.members.size-1)/2,0)>5000;
  const edges=[];
  if (!dense) for (const p of nodes) {
    for (const link of neighbors(p)) if (p.id<link.b.id) edges.push(link);
  }
  for (const p of nodes) {
    const active=[...p.groups].filter(g=>g.members.size>1);
    p.degree=active.length===0 ? 0 : active.length===1 ? active[0].members.size-1 : adjacent(p).size;
    p.r=2.3+1.9*Math.log2(1+p.degree);
  }
  // Prefer specific shared topics over a tag applied to almost the whole library.
  const score=g=>g.members.size <= 12 ? g.members.size : 144/g.members.size;
  groups.sort((a,b)=>score(b)-score(a));
  const clusters=[], assigned=new Set();
  for (const g of groups) {
    const members=[...g.members].filter(p=>!assigned.has(p));
    if (members.length<2) continue;
    members.sort((a,b)=>b.groups.size-a.groups.size);
    for (const p of members) assigned.add(p);
    clusters.push({members,label:g.label});
  }
  for (const p of nodes) if (!assigned.has(p)) clusters.push({members:[p],label:""});
  return {neighbors,edges,dense,clusters};
}

function layout(clusters,aspect) {
  const nodes=clusters.flatMap(c=>c.members);
  const groups=new Set(nodes.flatMap(p=>[...p.groups]).filter(g=>g.members.size>1));
  // Stable starting positions keep identical maps reproducible.
  let seed=127;
  function jitter() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296-.5;
  }
  const ratio=Math.sqrt(Math.min(3,Math.max(.5,aspect)));
  const span=140*Math.sqrt(nodes.length);
  for (const c of clusters) {
    const x=jitter()*span,y=jitter()*span,spread=100*Math.sqrt(c.members.length);
    for(const p of c.members) {
      p.x=(x+jitter()*spread)*ratio;
      p.y=(y+jitter()*spread)/ratio;
    }
  }
  // Shared attributes attract papers toward their current centroid.
  // Local repulsion uses a spatial grid instead of comparing every pair.
  const iterations=nodes.length>1500?30:70;
  const cell=175;
  for(let i=0;i<iterations;i++) {
    const cooling=1-i/iterations;
    const grid=new Map();
    for(const p of nodes) {
      p.fx=-.008*p.x/ratio;
      p.fy=-.008*p.y*ratio;
      p.mass=0;
    }
    for(const {members} of groups) {
      let x=0,y=0;
      for(const p of members) {x+=p.x;y+=p.y;}
      x/=members.size;y/=members.size;
      const weight=1/Math.sqrt(members.size);
      for(const p of members) {
        p.fx+=.11*weight*(x-p.x);
        p.fy+=.11*weight*(y-p.y);
        p.mass+=weight;
      }
    }
    for(const p of nodes) {
      const rate=cooling/Math.max(1,p.mass);
      p.fx*=rate;p.fy*=rate;
      const col=Math.floor(p.x/cell),row=Math.floor(p.y/cell);
      for(let j=col-1;j<=col+1;j++) for(let k=row-1;k<=row+1;k++) {
        const batch=grid.get(j+":"+k);
        if(!batch) continue;
        for(const q of batch) {
          const x=p.x-q.x,y=(p.y-q.y)*1.45;
          const d=Math.hypot(x,y)||.001;
          const gap=Math.min(cell,94+p.r+q.r);
          if(d>=gap) continue;
          const force=(gap-d)*(.21+.08*cooling)/d;
          p.fx+=x*force;p.fy+=y*force/1.45;
          q.fx-=x*force;q.fy-=y*force/1.45;
        }
      }
      const key=col+":"+row;
      if(!grid.has(key)) grid.set(key,[]);
      grid.get(key).push(p);
    }
    for(const p of nodes) {
      const limit=Math.max(1,Math.hypot(p.fx,p.fy)/28);
      p.x+=p.fx/limit;p.y+=p.fy/limit;
    }
  }
}

if (typeof module!=="undefined") module.exports={readPaper,indexTags,shared,citation,searchable,network,layout,linkBetween};
