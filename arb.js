/* Moteur de recherche de la partie arbitrage (chargé à la demande par app.js). */
(function(){
"use strict";
const esc = s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
/* minuscules sans accents, caractère pour caractère (les positions restent valables dans le texte d'origine) */
const fold = s=>{ let o=""; for(const c of s){ const d=c.normalize("NFD").replace(/[̀-ͯ]/g,""); const x=(d[0]||c).toLowerCase(); o+= x.length===c.length ? x : c; } return o.replace(/[’‘]/g,"'"); };
const SCOPES = [["","Tout"],["livre","Livre de l’arbitre"],["regl","Règlements fédéraux"],["prepa","Fiches de préparation"],["annales","Questions d’annales"]];
const EXAMPLES = ["retard autorisé","pièce touchée","article 7.5","forfait","appareil électronique","nulle 75 coups","mutés","départage"];
const SYN = { portable:["portable","telephone","appareil electronique"], telephone:["telephone","portable","appareil electronique"], nulle:["nul"], nullite:["nul"] };
let IDX = null;

/* blocs de texte d'une section : la même découpe sert à l'indexation et au surlignage à l'arrivée */
const SEL = "p,li,tr,h4";
function blocks(root){
  return [...root.querySelectorAll(SEL)].filter(el=>!el.querySelector(SEL) && (el.tagName==="TR" || !el.closest("tr")) && el.textContent.trim().length>1);
}
const textOf = el => (el.tagName==="TR" ? [...el.children].map(c=>c.textContent).join(" | ") : el.textContent).replace(/\s+/g," ").trim();
const isHead = el => el.tagName==="H4" || (el.tagName==="P" && el.querySelector("b,strong") && el.textContent.trim().length<90 && el.querySelector("b,strong").textContent.trim().length >= el.textContent.trim().length-4);

function scopeOf(f){
  if(f.categorie==="Annales d’examen") return "annales";
  if(f.categorie!=="Arbitrage") return null;
  if(f.groupe.startsWith("Règlements")) return "regl";
  if(f.groupe.startsWith("Préparation") || f.groupe.startsWith("Documents")) return "prepa";
  return "livre";
}

function build(F){
  IDX = [];
  const tpl = document.createElement("template"), seenQ = new Set();
  F.forEach(f=>{
    const sc = scopeOf(f); if(!sc) return;
    if(sc==="annales"){
      if(!f.quiz || f.quiz.type!=="exam") return;
      f.quiz.q.forEach(q=>{
        const stem=q.s.join(" "), key=stem.slice(0,200)+(q.o[0]?q.o[0][1]:"");
        if(seenQ.has(key)) return; seenQ.add(key);            // sujets identiques métropole / DOM-TOM
        const body=[stem, q.o.map(o=>o[0]+") "+o[1]).join(" "), q.r, q.e.join(" ")].join(" ").replace(/\s+/g," ");
        IDX.push({sc, href:`#/${f.id}/q${q.n}`, where:`${f.titre} · question ${q.n}`, sec:q.o.length?"QCM":"Question ouverte", raw:body, n:fold(body), cn:fold(f.titre), head:false});
      });
      return;
    }
    f.sections.forEach((s,k)=>{
      tpl.innerHTML = s.intro || "";
      let ctx = "";
      const list = blocks(tpl.content);
      list.forEach((el,b)=>{
        const raw = textOf(el); if(!raw) return;
        const head = !!isHead(el); if(head) ctx = raw;
        IDX.push({sc, href:`#/${f.id}/s${k}/b${b}`, where:(f.num?f.num+" · ":"")+f.titre, sec:s.titre+(ctx && !head ? " › "+ctx : ""), raw, n:fold(raw), cn:fold(s.titre+" "+f.titre+" "+(head?"":ctx)), head, laws:f.id==="arb_2_1", after:head&&list[b+1]?textOf(list[b+1]):""});
      });
    });
  });
}

/* ---- analyse de la requête ---- */
const reEsc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
function parse(query){
  let q = fold(query).trim(); const terms = []; let art = null;
  q = q.replace(/"([^"]+)"/g,(m,p)=>{ terms.push({alts:[reEsc(p.trim())], show:p.trim()}); return " "; });
  const am = q.match(/(?:^|\s)(?:art(?:icle|\.)?\s*)?((?:[a-g]\.\d+(?:\.\d+)*)|(?:\d{1,2}(?:\.\d{1,2})+))(?=\s|$)/) || q.match(/(?:^|\s)art(?:icle|\.)?\s*(\d{1,2})(?=\s|$)/);
  if(am){ art = am[1]; q = q.replace(am[0]," "); }
  q.split(/[\s,;:!?()]+/).filter(Boolean).forEach(w=>{
    if(["le","la","les","de","des","du","d","l","un","une","et","ou","en","au","aux","a","est","que","qui","si","pour","sur","dans"].includes(w)) return;
    w = w.replace(/^[dlj]'/,"");
    const alts = (SYN[w]||[w]).map(a=>{
      const stem = a.length>3 ? a.replace(/[sx]$/,"") : a;
      return stem.length<=3 && !SYN[w] ? reEsc(stem)+"s?(?![a-z0-9])" : reEsc(stem);
    });
    terms.push({alts, show:w});
  });
  terms.forEach(t=>t.re = new RegExp("(?<![a-z0-9])(?:"+t.alts.join("|")+")"));
  return {terms, art};
}

function search(query, scope){
  const {terms, art} = parse(query);
  if(!terms.length && !art) return {res:[], terms, art};
  const artStart = art && new RegExp("^(?:article\\s+)?"+reEsc(art)+"(?!\\d)");           // le texte de l'article lui-même
  const artCite  = art && new RegExp("(?<![a-z0-9.])"+(art.includes(".")?"":"article\\s+")+reEsc(art)+"(?![0-9])");
  const res = [];
  for(const e of IDX){
    if(scope && e.sc!==scope) continue;
    let score = 0, inBody = 0, ok = true;
    for(const t of terms){
      if(t.re.test(e.n)){ inBody++; score += 10 + Math.min(5, e.n.split(t.re).length-1); }
      else if(t.re.test(e.cn)) score += 3;
      else { ok = false; break; }
    }
    if(!ok) continue;
    if(art){
      if(artStart.test(e.n) && e.sc!=="annales") score += (e.sc==="livre"?200:150) + (e.laws?40:0) - e.n.split(" ")[0].length;
      else if(artCite.test(e.n)) score += 20;
      else if(e.head && artStart.test(e.cn)) score += 15;
      else continue;
    } else if(!inBody) continue;
    if(terms.length>1){ const ph = terms.map(t=>t.show).join(" "); if(e.n.includes(ph)) score += 40; }
    if(e.head) score += 4;
    score += {livre:6, regl:5, prepa:3, annales:0}[e.sc];
    score -= Math.min(4, e.n.length/400);
    res.push({e, score});
  }
  res.sort((a,b)=>b.score-a.score);
  /* au plus 3 résultats par section pour que la liste reste variée */
  const per = {}, out = [];
  for(const r of res){ const k = r.e.sc==="annales" ? r.e.href : r.e.href.replace(/\/b\d+$/,""); per[k]=(per[k]||0)+1; if(per[k]<=3) out.push(r); }
  return {res:out, terms, art};
}

function snippet(e, terms, art){
  if(e.after) e = {raw:e.raw+" — "+e.after, n:e.n+" — "+fold(e.after)};
  const pats = terms.map(t=>t.re.source).concat(art?[reEsc(art)]:[]);
  const re = pats.length ? new RegExp("(?:"+pats.join("|")+")[a-z0-9]*","g") : null;
  const hits = []; if(re){ let m; while((m=re.exec(e.n)) && hits.length<30){ hits.push([m.index, m.index+m[0].length]); if(!m[0].length) re.lastIndex++; } }
  const a = hits.length ? Math.max(0, hits[0][0]-80) : 0, b = Math.min(e.raw.length, a+300);
  let h = "", p = a;
  hits.filter(x=>x[0]>=a && x[1]<=b).forEach(([x,y])=>{ if(x<p) return; h += esc(e.raw.slice(p,x))+"<mark>"+esc(e.raw.slice(x,y))+"</mark>"; p=y; });
  return (a?"… ":"") + h + esc(e.raw.slice(p,b)) + (b<e.raw.length?" …":"");
}

/* ---- page ---- */
const LABEL = {livre:"Livre", regl:"Règlement", prepa:"Préparation", annales:"Annales"};
function mount(el, F, query, scope){
  if(!IDX) build(F);
  let shown = 30, timer = null;
  el.innerHTML = `<div class="tsearch asearch"><header class="fh"><div class="kick">Arbitrage</div><h2>Rechercher dans l’arbitrage</h2></header>
    <input id="aq" type="search" value="${esc(query)}" placeholder="Un mot, une question, un numéro d’article (7.5, A.4)…" aria-label="Rechercher dans la partie arbitrage" autocomplete="off">
    <div class="chips" role="group" aria-label="Où chercher">${SCOPES.map(([v,t])=>`<button data-sc="${v}" class="${v===scope?"on":""}" aria-pressed="${v===scope}">${t}</button>`).join("")}</div>
    <div id="ares" aria-live="polite"></div></div>`;
  const input = el.querySelector("#aq"), box = el.querySelector("#ares");
  const run = ()=>{
    const v = input.value.trim();
    try{ history.replaceState(null,"","#/arbitrage/"+encodeURIComponent(v)+"/"+scope); }catch(e){}
    if(v.length<2){
      box.innerHTML = `<p class="muted">Cherchez dans le Livre de l’arbitre, les règlements fédéraux, les fiches de préparation et les questions d’annales. Mettez une expression entre guillemets pour la chercher telle quelle.</p>
        <div class="chips ex">${EXAMPLES.map(x=>`<button data-ex="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;
      box.querySelectorAll("[data-ex]").forEach(b=>b.onclick=()=>{ input.value=b.dataset.ex; shown=30; run(); });
      return;
    }
    const {res, terms, art} = search(v, scope);
    if(!res.length){ box.innerHTML = `<p class="muted">Aucun résultat. Essayez avec moins de mots${scope?" ou en cherchant dans « Tout »":""}.</p>`; return; }
    box.innerHTML = `<p class="muted">${res.length} résultat${res.length>1?"s":""}${art?` · article <b>${esc(art.toUpperCase())}</b> en tête`:""}</p><div class="sr">`+
      res.slice(0,shown).map(({e})=>`<a class="hit" href="${e.href}"><span class="tag t-${e.sc}">${LABEL[e.sc]}</span><b>${esc(e.where)}</b><span class="sec">${esc(e.sec)}</span><span class="sn">${snippet(e,terms,art)}</span></a>`).join("")+
      `</div>`+(res.length>shown?`<div class="frow"><button class="btn" id="more">Afficher plus de résultats</button></div>`:"");
    const m = box.querySelector("#more"); if(m) m.onclick=()=>{ shown+=30; run(); };
  };
  input.oninput = ()=>{ clearTimeout(timer); timer=setTimeout(()=>{ shown=30; run(); }, 180); };
  el.querySelectorAll("[data-sc]").forEach(b=>b.onclick=()=>{
    scope=b.dataset.sc; shown=30;
    el.querySelectorAll("[data-sc]").forEach(x=>{ const on=x===b; x.classList.toggle("on",on); x.setAttribute("aria-pressed",on); });
    run();
  });
  run();
  if(!query) input.focus();
}

function highlight(section, n){
  const el = blocks(section.querySelector(".intro") || section)[n];
  if(!el) return false;
  el.classList.add("found"); el.scrollIntoView({block:"center"});
  return true;
}

window.ARB = { mount, highlight, search:(F,q,sc)=>{ if(!IDX) build(F); return search(q,sc); } };
})();
