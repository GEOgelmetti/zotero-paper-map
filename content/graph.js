"use strict";
function createGraph(canvas,onPaper,onLink) {
  const ctx=canvas.getContext("2d");
  // Use the same ColorBrewer Greys swatches as the layer controls.
  const colors=["", ...["red","green","blue","purple"].map(id=>
    getComputedStyle(document.getElementById(id)).getPropertyValue("--ink").trim())];
  // Keep the pattern readable at every zoom level, including on thick links.
  const patterns=[[],[],[8,5],[0.1,5],[9,4,0.1,4]];
  let nodes=[],labels=[],edges=[],selected,pair,hover,drag,segments=[];
  let w=1,h=1,s=1,dx=0,dy=0,frame;
  function refresh() {
    if (!frame) frame=requestAnimationFrame(paint);
  }
  function fit() {
    let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
    function include(x,y,radius) {
      l=Math.min(l,x-radius); r=Math.max(r,x+radius);
      t=Math.min(t,y-radius); b=Math.max(b,y+radius);
    }

    for (const p of nodes) include(p.x,p.y,p.r);
    if (nodes.length) {
      s=Math.min(2.5,(w-90)/(r-l),(h-110)/(b-t));
      s=Math.max(.001,s);
      dx=w/2-(l+r)*s/2; dy=(h-24)/2-(t+b)*s/2;
    }
    refresh();
  }
  function resize() {
    w=canvas.clientWidth; h=canvas.clientHeight;
    canvas.width=Math.round(w*devicePixelRatio);
    canvas.height=Math.round(h*devicePixelRatio);
    fit();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function zoom(f,x=w/2,y=h/2) {
    const next=Math.max(.001,Math.min(6,s*f));
    dx=x-(x-dx)*next/s; dy=y-(y-dy)*next/s;
    s=next; refresh();
  }
  function edge(e) {
    const {a,b,channels,width}=e;
    const active=e===hover || e===pair;
    const focus=hover?.degree!=null?hover:selected;
    const near=a===focus || b===focus;
    const len=Math.hypot(b.x-a.x,b.y-a.y)||1;
    const thick=Math.max(1.2/s,width*.56)+(active?1.5/s:0);
    ctx.globalAlpha=active ? 1 : pair ? .11 : near ? 1 : edges.length>80 ? .5 : .82;
    ctx.lineWidth=thick;
    channels.forEach((channel,i)=>{
      const offset=(i-(channels.length-1)/2)*(width+3);
      const bend=Math.min(32,len*.095)*(a.id<b.id?1:-1)+offset;
      const steps=10;
      const mixed=channel[0]!==channel[1];
      let x=a.x,y=a.y;
      for(let j=1;j<=steps;j++) {
        const t=j/steps,shift=bend*4*t*(1-t)/len;
        const X=a.x+(b.x-a.x)*t-(b.y-a.y)*shift;
        const Y=a.y+(b.y-a.y)*t+(b.x-a.x)*shift;
        if(j===1 || (mixed && j===6)) {
          const type=channel[j===1?0:1];
          ctx.strokeStyle=colors[type];
          ctx.setLineDash(patterns[type].map(n=>n*Math.max(1/s,thick/2.5)));
          ctx.beginPath();ctx.moveTo(x,y);
        }
        ctx.lineTo(X,Y);
        if((mixed && j===5) || j===steps) ctx.stroke();
        segments.push({x,y,X,Y,e});
        x=X;y=Y;
      }
    });
    ctx.setLineDash([]);
    ctx.globalAlpha=1;
  }
  function drawPapers() {
    // Place text in screen coordinates to keep Courier legible while zooming.
    const occupied=[],visible=[];
    labels=[];
    ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
    for(const p of nodes) {
      const x=p.x*s+dx,y=p.y*s+dy,r=Math.max(2,p.r*s);
      if(x+r<0 || y+r<0 || x-r>w || y-r>h) continue;
      ctx.fillStyle="#050505";
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      const active=pair?p===pair.a || p===pair.b:p===selected;
      visible.push({p,x,y,r,active,priority:(p===hover?2000000:active?1000000:0)+p.degree});
      occupied.push({l:x-r-2,t:y-r-2,b:y+r+2,r:x+r+2});
    }
    visible.sort((a,b)=>b.priority-a.priority);
    ctx.textAlign="left";ctx.textBaseline="middle";
    const size=Math.max(10,Math.min(14,10+s*1.25));
    const height=size+6;
    const budget=Math.max(10,Math.ceil(w*h/4800));
    for(const {p,x,y,r,active} of visible.slice(0,budget)) {
      const bold=active || p===hover;
      ctx.font=(bold?"bold ":"")+size+'px "Courier New",Courier,monospace';
      const max=s<.7?14:s<1.6?20:38;
      const title=p.title.length>max?p.title.slice(0,max-1).trimEnd()+"…":p.title;
      const text=title+(p.year && (s>1.3 || nodes.length<30)?" · "+p.year:"");
      const width=ctx.measureText(text).width+6;
      const gap=r+5;
      const candidates=[[x+gap,y-height/2],[x-width-gap,y-height/2],
        [x-width/2,y-gap-height],[x-width/2,y+gap],
        [x+gap,y-height-4],[x+gap,y+4],[x-width-gap,y-height-4],[x-width-gap,y+4]];
      if(bold) {
        for(let delta=1;delta<=4;delta++) {
          candidates.push([x-width/2,y-gap-height*(1+delta)],[x-width/2,y+gap+height*delta]);
        }
      }
      for(let [l,t] of candidates) {
        if(t+height<=y-gap || t>=y+gap) l=Math.min(w-width-3,Math.max(3,l));
        if(l<1 || l+width>w || t<1 || t+height>h || (l<165 && t+height>h-57)) continue;
        if(occupied.some(o=>o.l<l+width && o.r>l && o.t<t+height && o.b>t)) continue;
        const box={p,l,t,r:l+width,b:t+height};
        occupied.push(box);labels.push(box);
        if(bold && (t>y+gap+1 || t+height<y-gap-1)) {
          ctx.strokeStyle="#111";ctx.lineWidth=.8;
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(l+width/2,t+height/2);ctx.stroke();
        }
        ctx.fillStyle="rgba(255,255,255,.91)";
        ctx.fillRect(l,t,width,height);
        ctx.fillStyle="#111";
        ctx.fillText(text,l+3,t+height/2);
        if(bold) ctx.fillRect(l+3,t+height-2,width-6,1);
        break;
      }
    }
  }
  function paint() {
    frame=0;segments=[];
    ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
    ctx.fillStyle="white";ctx.fillRect(0,0,w,h);
    ctx.translate(dx,dy);ctx.scale(s,s);
    ctx.lineCap="round";
    for(const e of edges) if(e!==hover && e!==pair) edge(e);
    if(pair) edge(pair);
    if(hover?.channels && hover!==pair) edge(hover);
    drawPapers();
  }
  function hit(e) {
    const x=(e.offsetX-dx)/s,y=(e.offsetY-dy)/s;
    for(let i=nodes.length-1;i>=0;i--) {
      const p=nodes[i];
      if(Math.hypot(x-p.x,y-p.y)<=Math.max(p.r,5/s)) return p;
    }
    const label=labels.find(o=>e.offsetX>=o.l && e.offsetX<=o.r && e.offsetY>=o.t && e.offsetY<=o.b);
    if(label) return label.p;
    let best=5/s,found;
    for(const seg of segments) {
      const vx=seg.X-seg.x,vy=seg.Y-seg.y;
      const t=Math.max(0,Math.min(1,((x-seg.x)*vx+(y-seg.y)*vy)/(vx*vx+vy*vy||1)));
      const d=Math.hypot(x-seg.x-t*vx,y-seg.y-t*vy);
      if(d<best) {found=seg.e;best=d;}
    }
    return found;
  }
  canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.15:1/1.15,e.offsetX,e.offsetY);};
  canvas.onpointerdown=e=>{
    if(e.button!==0) return;
    if(e.isTrusted) {
      try { canvas.setPointerCapture(e.pointerId); }
      catch(err) { if(err.name!=="NotFoundError") throw err; }
    }
    const target=hit(e),p=target?.channels?null:target;
    drag={target,p,x:e.clientX,y:e.clientY,ox:p?p.x:dx,oy:p?p.y:dy};
  };
  canvas.onpointermove=e=>{
    if(!drag) {
      const next=hit(e);
      if(next===hover) return;
      hover=next;
      canvas.style.cursor=hover?"pointer":"grab";
      canvas.title=hover?.channels?hover.a.title+" ↔ "+hover.b.title+" · Click to inspect":hover?hover.title+" · "+hover.degree+" connections":"";
      refresh();return;
    }
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    if(!drag.moved && Math.hypot(x,y)<4) return;
    drag.moved=true;
    if(drag.p) {drag.p.x=drag.ox+x/s;drag.p.y=drag.oy+y/s;}
    else {dx=drag.ox+x;dy=drag.oy+y;}
    refresh();
  };
  canvas.onpointerup=()=>{
    const click=drag && !drag.moved && drag.target;
    drag=null;
    if(click) click.channels?onLink(click):onPaper(click);
  };
  canvas.onpointercancel=()=>{drag=null;};
  canvas.onpointerleave=()=>{hover=null;refresh();};
  return {
    fit,zoom,
    load(items,groups) {
      nodes=items;
      layout(groups,w/Math.max(1,h));fit();
    },
    show(p,links,link,center) {
      selected=p;edges=links;pair=link;hover=null;
      if(center && p) {s=Math.max(s,1.3);dx=w/2-p.x*s;dy=h/2-p.y*s;}
      refresh();
    }
  };
}
