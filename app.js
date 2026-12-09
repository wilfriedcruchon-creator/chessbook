(function(){
"use strict";
const F = window.FICHES || [];
const GLYPH = {k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"};
const FILES = "abcdefgh";
const $ = (s,el=document)=>el.querySelector(s);
const esc = s=>String(s).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));

function parseFen(fen){
  const rows = fen.split(" ")[0].split("/"), b = [];
  for(const r of rows){ const row=[]; for(const ch of r){ if(/\d/.test(ch)) for(let i=0;i<+ch;i++) row.push(null); else row.push(ch);} b.push(row);}
  return b;
}
function sqXY(sq, flip){
  const f = FILES.indexOf(sq[0]), r = +sq[1]-1;
  return flip ? [7-f, r] : [f, 7-r];
}
function boardSVG(fen, o={}){
  const flip = o.orientation==="b", S=44, M=16, W=S*8+M*2;
  const b = parseFen(fen);
  let s = `<svg viewBox="0 0 ${W} ${W}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagramme">`;
  s += `<rect width="${W}" height="${W}" fill="#3b3229"/>`;
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const light=(x+y)%2===0;
    s += `<rect x="${M+x*S}" y="${M+y*S}" width="${S}" height="${S}" fill="${light?"#f0d9b5":"#b58863"}"/>`;
  }
  for(const sq of (o.cases||[])){ const [x,y]=sqXY(sq,flip); s+=`<rect x="${M+x*S}" y="${M+y*S}" width="${S}" height="${S}" fill="#ffd400" opacity=".45"/>`; }
  for(let i=0;i<8;i++){
    const fl = flip?FILES[7-i]:FILES[i], rk = flip? i+1 : 8-i;
    s += `<text x="${M+i*S+S/2}" y="${W-4}" font-size="10" fill="#d9cdb8" text-anchor="middle">${fl}</text>`;
    s += `<text x="${M/2}" y="${M+i*S+S/2+3.5}" font-size="10" fill="#d9cdb8" text-anchor="middle">${rk}</text>`;
  }
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    // b[row 0 = rank 8]
    const p = flip ? b[7-y][7-x] : b[y][x];
    if(!p) continue;
    const white = p===p.toUpperCase();
    s += `<text x="${M+x*S+S/2}" y="${M+y*S+S*0.78}" font-size="${S*0.86}" text-anchor="middle" font-family="'Segoe UI Symbol','DejaVu Sans','Noto Sans Symbols 2',serif" fill="${white?"#fff":"#111"}" stroke="${white?"#111":"#fff"}" stroke-width="${white?1.3:0.5}" paint-order="stroke">${GLYPH[p.toLowerCase()]}︎</text>`;
  }
  const cols = ["#2e8b3d","#c98a00","#c0392b","#2b6cb0"];
  (o.fleches||[]).forEach((a,i)=>{
    let col = cols[0], m=a;
    if(a.includes(":")){ let [c,mm]=a.split(":"); if(/^[a-h][1-8][a-h][1-8]$/.test(c)) [c,mm]=[mm,c]; col=({v:cols[0],j:cols[1],r:cols[2],b:cols[3]})[c]||cols[0]; m=mm; }
    const [x1,y1]=sqXY(m.slice(0,2),flip), [x2,y2]=sqXY(m.slice(2,4),flip);
    const cx1=M+x1*S+S/2, cy1=M+y1*S+S/2, cx2=M+x2*S+S/2, cy2=M+y2*S+S/2;
    const dx=cx2-cx1, dy=cy2-cy1, L=Math.hypot(dx,dy), ux=dx/L, uy=dy/L, hw=11, hl=13;
    const ex=cx2-ux*hl, ey=cy2-uy*hl, sx=cx1+ux*8, sy=cy1+uy*8;
    s += `<g opacity=".82" fill="${col}" stroke="${col}"><line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke-width="7" stroke-linecap="round"/>`+
         `<polygon stroke="none" points="${cx2},${cy2} ${ex-uy*hw},${ey+ux*hw} ${ex+uy*hw},${ey-ux*hw}"/></g>`;
  });
  return s + "</svg>";
}

function byCat(){
  const cats = {};
  F.forEach(f=>{ const c=cats[f.categorie]=cats[f.categorie]||{}; (c[f.groupe]=c[f.groupe]||[]).push(f); });
  return cats;
}
function nav(cur){
  const cats = byCat();
  let h = `<h1>ChessBook</h1>
  <input id="q" type="search" placeholder="Rechercher (Entrée : dans le texte)" aria-label="Rechercher">
  <a href="#/" class="${cur===""?"on":""}"><span class="n">⌂</span>Accueil</a>
  <a href="#/trouver" class="${cur==="trouver"?"on":""}"><span class="n">♞</span>Trouver le chapitre de ma partie</a>
  <a href="#/arbitrage" class="${cur==="arbitrage"?"on":""}"><span class="n">⚖</span>Recherche arbitrage</a>`;
  for(const c in cats){
    h += `<div class="cat">${esc(c)}</div>`;
    const groups = cats[c];
    for(const g in groups){
      const open = groups[g].some(f=>f.id===cur);
      h += `<details class="dg" ${open?"open":""}><summary class="grp">${esc(g)}</summary>`;
      groups[g].forEach(f=>{ h += `<a href="#/${f.id}" data-t="${esc([f.titre,f.groupe,f.num,f.resume,...(f.idees||[]),...f.sections.map(x=>x.titre)].join(" ").replace(/<[^>]*>/g," ").replace(/"/g,"'").toLowerCase())}" class="${cur===f.id?"on":""}"><span class="n">${esc(f.num||"")}</span><span>${esc(f.titre)}</span></a>`; });
      h += `</details>`;
    }
  }
  h += `<div class="foot"><button id="theme">Thème clair / sombre</button> <button onclick="print()">Imprimer</button></div>`;
  return h;
}

function fichePage(f, i){
  let h = `<header class="fh"><div class="kick">${esc(f.groupe)}${f.num?" · "+esc(f.num):""}</div><h2>${esc(f.titre)}</h2>
    <div class="meta">${esc(f.duree)}${f.duree?" · ":""}Source : ${esc(f.source)}</div></header>`;
  h += `<div class="essentiel"><p>${f.resume}</p>${f.idees.length?"<ul>"+f.idees.map(x=>`<li>${x}</li>`).join("")+"</ul>":""}</div>`;
  if(f.sections.length>1) h += `<div class="toc">${f.sections.map((s,k)=>`<a href="#/${f.id}/s${k}" data-s="s${k}">${esc(s.titre)}</a>`).join("")}</div>`;
  f.sections.forEach((s,k)=>{
    h += `<section class="sec" id="s${k}"><h3>${esc(s.titre)}</h3>`;
    if(s.intro) h += `<div class="intro">${s.intro}</div>`;
    if(s.coups.length){
      const keys = new Set(s.points.map(p=>p.ply));
      let line = "";
      s.coups.forEach((m,j)=>{
        const mm = m.match(/^(\d+\.(?:\.\.)?)(.*)$/);
        const ply=j+1;
        if(mm){ if(!mm[1].endsWith("...") || j===0) line += `<span class="m n">${mm[1]}</span>`;
          line += `<span class="m ${keys.has(ply)?"key":""}">${esc(mm[2])}</span>`; }
      });
      h += `<div class="line" aria-label="Ordre des coups">${line}</div>`;
    }
    h += `<div class="cards">`;
    s.points.forEach(p=>{
      const ctx = p.ply? `Après ${esc(p.dernier)}` : (p.dernier ? esc(p.dernier) : "Position de départ");
      h += `<article class="card"><div class="bd">${boardSVG(p.fen,p)}</div><div><h4>${esc(p.titre||ctx)}</h4><div class="ctx">${p.titre?ctx:""}</div>`+
           (p.esprit?`<div class="esp"><b class="lbl">L'esprit de la position</b>${p.esprit}</div>`:"")+`</div></article>`;
    });
    h += `</div>`;
    if(s.conclusion) h += `<div class="concl">${s.conclusion}</div>`;
    h += `</section>`;
  });
  h += `<div class="two">`;
  if(f.retenir.length) h += `<div class="box"><h3>À retenir</h3><ul>${f.retenir.map(x=>`<li>${x}</li>`).join("")}</ul></div>`;
  if(f.pieges.length) h += `<div class="box warn"><h3>Pièges et erreurs fréquentes</h3><ul>${f.pieges.map(x=>`<li>${x}</li>`).join("")}</ul></div>`;
  h += `</div>`;
  const pv=F[i-1], nx=F[i+1];
  h += `<div class="pn"><div>${pv?`<a href="#/${pv.id}"><small>← Précédent</small>${esc(pv.titre)}</a>`:""}</div><div>${nx?`<a href="#/${nx.id}"><small>Suivant →</small>${esc(nx.titre)}</a>`:""}</div></div>`;
  return h;
}

function homePage(){
  const cats = byCat();
  let h = `<div class="home"><h2>ChessBook</h2>
    <a class="cta" href="#/trouver"><b>♞ Trouver le chapitre de ma partie</b><span>Collez ou importez un fichier PGN : le site vous ouvre le chapitre le plus utile.</span></a>
    <a class="cta" href="#/arbitrage"><b>⚖ Recherche arbitrage</b><span>Livre de l’arbitre, règlements fédéraux, fiches de préparation et questions d’annales : un mot ou un numéro d’article suffit.</span></a>`;
  for(const c in cats){
    h += `<h2 class="hc">${esc(c)}</h2>`;
    const groups = cats[c];
    for(const g in groups){
      h += `<h3>${esc(g)}</h3><div class="grid">`;
      groups[g].forEach(f=>{ h += `<a class="tile" href="#/${f.id}"><b>${esc(f.num||"")}</b><span>${esc(f.titre)}</span><small>${esc(f.duree)}</small></a>`; });
      h += `</div>`;
    }
  }
  return h + `</div>`;
}


/* ---- recherche dans tout le texte (chapitres, articles, parties commentées…) ---- */
let TXT = null;
const plain = h=>String(h||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/\s+/g," ").trim();
const fold = s=>{ let o=""; for(const c of s){ const d=c.normalize("NFD").replace(/[\u0300-\u036f]/g,""); o+=(d[0]||c).toLowerCase(); } return o; };
function buildTxt(){
  TXT=[];
  F.forEach((f,fi)=>{
    f.sections.forEach((s,k)=>{
      const raw = plain([s.intro, s.conclusion, ...(s.points||[]).map(p=>(p.titre||"")+" "+(p.esprit||""))].join(" "));
      TXT.push({fi,k,titre:s.titre||"",raw,norm:fold(raw),tn:fold((s.titre||"")+" "+f.titre)});
    });
    const extra = plain([f.resume, ...(f.idees||[]), ...(f.retenir||[]), ...(f.pieges||[])].join(" "));
    if(extra) TXT.push({fi,k:-1,titre:"Résumé du chapitre",raw:extra,norm:fold(extra),tn:fold(f.titre)});
  });
}
function textSearchPage(term, cat){
  if(!TXT) buildTxt();
  const toks = fold(term).split(/\s+/).filter(t=>t.length>0);
  const cats = [...new Set(F.map(f=>f.categorie))];
  let h = `<div class="tsearch"><header class="fh"><div class="kick">Recherche</div><h2>Dans tout le texte</h2></header>
    <form id="tform"><input id="tq" type="search" value="${esc(term)}" placeholder="Ex. : forfait, article 12.3, pendule…" aria-label="Terme recherché">
    <select id="tcat" aria-label="Catégorie"><option value="">Tout le site</option>${cats.map(c=>`<option ${c===cat?"selected":""}>${esc(c)}</option>`).join("")}</select>
    <button class="btn pri" type="submit">Chercher</button></form>`;
  if(!toks.length){ return h+`<p class="muted">Tapez un ou plusieurs mots : tous doivent figurer dans la même section.</p></div>`; }
  const res=[];
  TXT.forEach(e=>{
    if(cat && F[e.fi].categorie!==cat) return;
    let ok=true, score=0;
    for(const t of toks){ const i=e.norm.indexOf(t); if(i<0 && e.tn.indexOf(t)<0){ ok=false; break; } score += (e.tn.indexOf(t)>=0?20:0) + (i>=0?Math.min(10,e.norm.split(t).length-1):0); }
    if(ok) res.push({e,score});
  });
  res.sort((a,b)=>b.score-a.score || a.e.fi-b.e.fi || a.e.k-b.e.k);
  const shown=res.slice(0,150);
  h += `<p class="muted">${res.length} section${res.length>1?"s":""} trouvée${res.length>1?"s":""}${res.length>150?" (150 premières affichées)":""}.</p><div class="sr">`;
  shown.forEach(({e})=>{
    const f=F[e.fi];
    const pos = toks.map(t=>e.norm.indexOf(t)).filter(i=>i>=0).sort((a,b)=>a-b);
    const p0 = pos.length?pos[0]:0, a=Math.max(0,p0-90), b=Math.min(e.raw.length,p0+230);
    let sn = esc(e.raw.slice(a,b));
    toks.forEach(t=>{ const re=new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&").replace(/[aeiouc]/g,m=>({a:"[aàâä]",e:"[eéèêë]",i:"[iîï]",o:"[oôö]",u:"[uùûü]",c:"[cç]"}[m])),"gi"); sn=sn.replace(re,m=>`<mark>${m}</mark>`); });
    const link = e.k>=0 ? `#/${f.id}/s${e.k}` : `#/${f.id}`;
    h += `<a class="hit" href="${link}"><b>${esc(f.num?f.num+" · ":"")}${esc(f.titre)}</b><span class="sec">${esc(e.titre)}</span><span class="sn">${a>0?"… ":""}${sn}${b<e.raw.length?" …":""}</span></a>`;
  });
  return h+`</div></div>`;
}

/* ---- recherche par PGN : le module pgnfinder.js n'est chargé qu'à la demande ---- */
const BK = "cb_found";
let findIdx = null;
function loadFinder(){
  return window.PGNF ? Promise.resolve() : new Promise((ok,ko)=>{
    const s=document.createElement("script"); s.src="pgnfinder.js"; s.onload=ok; s.onerror=()=>ko(new Error("pgnfinder.js")); document.head.appendChild(s); });
}
function finderPage(){
  return `<div class="finder"><header class="fh"><div class="kick">Outil</div><h2>Trouver le chapitre de ma partie</h2></header>
  <div class="essentiel"><p>Collez le PGN de votre partie (chess.com, Lichess, ChessBase…) ou importez le fichier. Le site rejoue la partie, la compare aux positions de tous les chapitres et ouvre directement le plus proche : ouverture suivie ou finale atteinte. Tout se passe dans votre navigateur, rien n'est envoyé.</p></div>
  <textarea id="pgn" rows="10" placeholder="[Event &quot;…&quot;]&#10;&#10;1. e4 e5 2. Nf3 Nc6 3. Bb5 …" spellcheck="false" aria-label="PGN de la partie"></textarea>
  <div class="frow"><label class="btn">Importer un fichier .pgn<input id="pgnfile" type="file" accept=".pgn,.txt,text/plain" hidden></label><button id="go" class="btn pri">Trouver le chapitre</button></div>
  <div id="fres" aria-live="polite"></div></div>`;
}
function finderInit(){
  const ta=$("#pgn"), res=$("#fres"); let games=[];
  const msg=(h,cls)=>{ res.innerHTML=`<div class="fmsg ${cls||""}">${h}</div>`; };
  function analyseGame(gi){
    const P=window.PGNF, rep=P.replay(games[gi]);
    if(rep.plies.length<2) return msg(rep.error ? `Coup illisible au demi-coup ${rep.error.ply} (« ${esc(rep.error.token)} »). Vérifiez le PGN.` : "Cette partie ne contient pas assez de coups.","w");
    findIdx = findIdx || P.buildIndex(F);
    const a=P.analyse(F,rep,findIdx), pb=P.pickBest(a);
    if(!pb) return msg("Aucun chapitre ne recoupe vraiment cette partie (ni ouverture connue, ni finale reconnaissable). Utilisez la recherche du menu pour parcourir les chapitres.","w");
    const seen=new Set([pb.best.id]), alts=[];
    [...a.theory.filter(x=>x.score>=0.4), ...a.ending.slice(0,3)].forEach(x=>{ if(!seen.has(x.id) && alts.length<5){ seen.add(x.id); alts.push({id:x.id,k:x.k,titre:x.titre}); } });
    let why=pb.best.why;
    if(rep.error) why += ` (Partie lue jusqu'au demi-coup ${rep.error.ply-1} : le coup « ${rep.error.token} » n'a pas pu être interprété.)`;
    try{ sessionStorage.setItem(BK, JSON.stringify({id:pb.best.id,why,alts})); }catch(e){}
    location.hash=`#/${pb.best.id}/s${pb.best.k}`;
  }
  function run(){
    const txt=ta.value.trim(); if(!txt) return msg("Collez d'abord un PGN ou importez un fichier.","w");
    loadFinder().then(()=>{
      games=window.PGNF.parsePGN(txt);
      if(!games.length) return msg("Aucun coup trouvé dans ce texte.","w");
      if(games.length===1) return analyseGame(0);
      res.innerHTML=`<div class="fmsg"><b>${games.length} parties trouvées</b> — choisissez celle à analyser :</div><div class="glist">`+
        games.map((g,k)=>{ const h=g.headers; return `<button data-g="${k}">${esc((h.White||"?")+" – "+(h.Black||"?"))}<small>${esc([h.Result,h.Date,h.Event].filter(x=>x&&x!=="?").join(" · "))}</small></button>`; }).join("")+`</div>`;
      res.querySelectorAll("button[data-g]").forEach(b=>b.onclick=()=>analyseGame(+b.dataset.g));
    }).catch(()=>msg("Le module de recherche n'a pas pu être chargé.","w"));
  }
  $("#go").onclick=run;
  $("#pgnfile").onchange=e=>{ const f=e.target.files[0]; if(f) f.text().then(t=>{ ta.value=t; run(); }); };
}
function foundBanner(id){
  let d=null; try{ d=JSON.parse(sessionStorage.getItem(BK)||"null"); }catch(e){}
  if(!d) return "";
  if(d.id!==id){ try{ sessionStorage.removeItem(BK); }catch(e){} return ""; }
  return `<div class="fbanner"><button class="x" aria-label="Fermer">✕</button><b>Chapitre trouvé à partir de votre partie</b><p>${esc(d.why)}</p>`+
    (d.alts.length?`<p class="alts">Autres pistes : ${d.alts.map(x=>`<a href="#/${x.id}/s${x.k}">${esc(x.titre)}</a>`).join(" · ")}</p>`:"")+
    `<p><a href="#/trouver">Analyser une autre partie</a></p></div>`;
}


/* cases à cocher mémorisées (plan de lecture) */
function initChecks(){
  const boxes=[...document.querySelectorAll("#main input[data-ck]")]; if(!boxes.length) return;
  const upd=()=>{ const p=document.getElementById("prog"); if(p) p.textContent=boxes.filter(c=>c.checked).length+" / "+boxes.length; };
  boxes.forEach(c=>{ const k="ck:"+c.dataset.ck; try{ c.checked=localStorage.getItem(k)==="1"; }catch(e){}
    c.onchange=()=>{ try{ localStorage.setItem(k,c.checked?"1":"0"); }catch(e){} upd(); }; });
  upd();
}

/* quiz des annales : le module quiz.js n'est chargé qu'à la demande */
function loadQuiz(){
  return window.QUIZ ? Promise.resolve() : new Promise((ok,ko)=>{
    const s=document.createElement("script"); s.src="quiz.js?v="+Date.now(); s.onload=ok; s.onerror=()=>ko(new Error("quiz.js")); document.head.appendChild(s); });
}

/* moteur de recherche de la partie arbitrage (arb.js) */
function loadArb(){
  return window.ARB ? Promise.resolve() : new Promise((ok,ko)=>{
    const s=document.createElement("script"); s.src="arb.js?v="+Date.now(); s.onload=ok; s.onerror=()=>ko(new Error("arb.js")); document.head.appendChild(s); });
}
const ARB_CATS = ["Arbitrage","Annales d’examen"];

/* documents chiffrés : le PDF est téléchargé puis déchiffré dans le navigateur */
function initDocs(f){
  const bytes = s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  document.querySelectorAll("#main [data-doc]").forEach(b=>b.onclick=async()=>{
    const d=f.docs.items[+b.dataset.doc], msg=b.parentNode.querySelector(".dlmsg"), open=b.dataset.mode==="open";
    const tab = open ? window.open("","_blank") : null;   // ouvert tout de suite, sinon le navigateur le bloque
    msg.textContent="Déchiffrement…"; b.disabled=true;
    try{
      const rep=await fetch("docs/"+d.f); if(!rep.ok) throw new Error("fichier introuvable");
      const key=await crypto.subtle.importKey("raw",bytes(f.docs.k),"AES-GCM",false,["decrypt"]);
      const clair=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(d.iv)},key,await rep.arrayBuffer());
      const url=URL.createObjectURL(new Blob([clair],{type:"application/pdf"}));
      if(tab && !tab.closed) tab.location.href=url;
      else { const l=document.createElement("a"); l.href=url; l.download=d.name; document.body.appendChild(l); l.click(); l.remove(); }
      msg.textContent="";
      setTimeout(()=>URL.revokeObjectURL(url),600000);
    }catch(e){ if(tab) tab.close(); msg.textContent="Impossible d’ouvrir le document (connexion ou fichier)."; }
    b.disabled=false;
  });
}

function route(){
  if(window.QUIZ) window.QUIZ.stop();
  const parts = (location.hash||"#/").replace(/^#\/?/,"").split("/");
  const id = parts[0]||"";
  const i = F.findIndex(f=>f.id===id);
  $("#nav").innerHTML = nav(i>=0||id==="trouver"||id==="arbitrage"?id:"");
  const main = $("#main");
  if(id==="texte"){ const term=decodeURIComponent(parts[1]||""), cat=decodeURIComponent(parts[2]||""); main.innerHTML=textSearchPage(term,cat); document.title="Recherche — ChessBook"; window.scrollTo(0,0);
    const fm=$("#tform"); fm.onsubmit=ev=>{ ev.preventDefault(); location.hash="#/texte/"+encodeURIComponent($("#tq").value.trim())+"/"+encodeURIComponent($("#tcat").value); }; if(!term) $("#tq").focus(); }
  else if(id==="arbitrage"){ document.title="Recherche arbitrage — ChessBook"; window.scrollTo(0,0);
    loadArb().then(()=>{ if(location.hash.startsWith("#/arbitrage")) window.ARB.mount(main,F,decodeURIComponent(parts[1]||""),parts[2]||""); }).catch(()=>{ main.innerHTML="<p>Le module de recherche n’a pas pu être chargé.</p>"; }); }
  else if(id==="trouver"){ main.innerHTML = finderPage(); document.title="Trouver le chapitre — ChessBook"; window.scrollTo(0,0); finderInit(); }
  else if(i<0){ main.innerHTML = homePage(); document.title="ChessBook"; window.scrollTo(0,0); }
  else if(F[i].quiz){ document.title = F[i].titre+" — ChessBook"; main.innerHTML = '<p class="muted">Chargement du quiz…</p>'; window.scrollTo(0,0);
    loadQuiz().then(()=>{ if(location.hash.replace(/^#\/?/,"").split("/")[0]!==id) return; const m=/^q(\d+)$/.exec(parts[1]||""); if(m) window.QUIZ.peek(main,F[i],F,+m[1]); else window.QUIZ.mount(main,F[i],F); }).catch(()=>{ main.innerHTML="<p>Le module de quiz n’a pas pu être chargé.</p>"; }); }
  else { main.innerHTML = foundBanner(id) + fichePage(F[i],i);
    if(ARB_CATS.includes(F[i].categorie)) main.insertAdjacentHTML("afterbegin", `<form class="asearch-mini" id="amini"><input type="search" placeholder="Rechercher dans l’arbitrage…" aria-label="Rechercher dans la partie arbitrage"><button class="btn" type="submit">Chercher</button></form>`);
    if(F[i].docs) initDocs(F[i]);
    const am=$("#amini"); if(am) am.onsubmit=ev=>{ ev.preventDefault(); location.hash="#/arbitrage/"+encodeURIComponent(am.querySelector("input").value.trim())+"/"; }; document.title = F[i].titre+" — ChessBook";
    const bx=$(".fbanner .x"); if(bx) bx.onclick=()=>{ try{sessionStorage.removeItem(BK)}catch(e){} $(".fbanner").remove(); };
    if(parts[1]){ const el=document.getElementById(parts[1]); if(el) el.scrollIntoView(); const m=/^b(\d+)$/.exec(parts[2]||""); if(el&&m) loadArb().then(()=>window.ARB.highlight(el,+m[1])); } else window.scrollTo(0,0); }
  initChecks();
  $("#nav").classList.remove("open");
  const q=$("#q");
  const dgs=[...document.querySelectorAll("nav details.dg")];
  dgs.forEach(d=>d.dataset.o=d.open?"1":"");
  const strip=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"");
  q.onkeydown=ev=>{ if(ev.key==="Enter" && q.value.trim()){ ev.preventDefault(); location.hash="#/texte/"+encodeURIComponent(q.value.trim()); } };
  q.oninput=()=>{
    const v=strip(q.value.toLowerCase().trim());
    dgs.forEach(d=>{
      let n=0;
      d.querySelectorAll("a[data-t]").forEach(a=>{ const m=!v||strip(a.dataset.t).includes(v); a.style.display=m?"":"none"; if(m)n++; });
      d.style.display=n?"":"none";
      d.open = v ? n>0 : !!d.dataset.o;
    });
    document.querySelectorAll("nav .cat").forEach(c=>{
      let e=c.nextElementSibling, any=false;
      while(e && !e.classList.contains("cat")){ if(e.style.display!=="none") any=true; e=e.nextElementSibling; }
      c.style.display=any?"":"none";
    });
  };
  $("#theme").onclick=()=>{ const r=document.documentElement; const dark = r.dataset.theme? r.dataset.theme==="dark" : matchMedia("(prefers-color-scheme: dark)").matches; r.dataset.theme = dark?"light":"dark"; try{localStorage.setItem("theme",r.dataset.theme)}catch(e){} };
}
try{ const t=localStorage.getItem("theme"); if(t) document.documentElement.dataset.theme=t; }catch(e){}
$(".burger").onclick=()=>$("#nav").classList.toggle("open");
addEventListener("hashchange",route);
document.addEventListener("keydown",e=>{ if(["INPUT","TEXTAREA","SELECT"].includes(e.target.tagName))return; const i=F.findIndex(f=>location.hash==="#/"+f.id); if(i>=0&&F[i].quiz)return;
  if(e.key==="ArrowRight"&&i>=0&&F[i+1]) location.hash="#/"+F[i+1].id; if(e.key==="ArrowLeft"&&i>0) location.hash="#/"+F[i-1].id; });
route();
})();


