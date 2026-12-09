/* Quiz interactifs des annales d'arbitrage (chargé à la demande par app.js). */
(function(){
"use strict";
const ST = "qz:stats", RUN = "qz:run:";
const esc = s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const load = (k,d)=>{ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch(e){ return d; } };
const save = (k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
const drop = k=>{ try{ localStorage.removeItem(k); }catch(e){} };
const fr = x=>(Math.round(x*10)/10).toString().replace(".",",");
const LETTERS = "abcde";
let POOL = {}, timer = null;

function buildPool(F){
  POOL = {};
  F.forEach(f=>{ if(f.quiz && f.quiz.type==="exam") f.quiz.q.forEach(q=>{
    POOL[f.quiz.key+"#"+q.n] = {q, uv:f.quiz.uv, label:f.quiz.uv+" "+f.quiz.session+(f.quiz.dom?" (DOM-TOM)":"")+" · question "+q.n, fid:f.id, session:f.quiz.session};
  }); });
}
const maxPts = q => q.o.length ? 1 : 1.5;
const shuffle = a=>{ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
/* les mêmes questions ont été posées en métropole et outre-mer : on évite les doublons dans les tirages */
const unique = ids=>{ const seen=new Set(); return ids.filter(id=>{ const k=POOL[id].q.s.join(" ").slice(0,160); if(seen.has(k)) return false; seen.add(k); return true; }); };

function pick(uv, nQcm, nOpen){
  const ids = unique(shuffle(Object.keys(POOL).filter(id=>!uv||POOL[id].uv===uv)));
  const qcm = ids.filter(id=>POOL[id].q.o.length).slice(0,nQcm), open = ids.filter(id=>!POOL[id].q.o.length).slice(0,nOpen);
  return qcm.concat(open);
}
const errors = ()=>{ const s=load(ST,{}); return Object.keys(s).filter(id=>POOL[id] && s[id]===0); };

/* ---------------- écrans d'accueil ---------------- */
function header(f){
  return `<header class="fh"><div class="kick">${esc(f.categorie)} · ${esc(f.groupe)}</div><h2>${esc(f.titre)}</h2><div class="meta">${esc(f.duree)} · Source : ${esc(f.source)}</div></header>`;
}
const NOTE = `<p class="note">Les réponses suivent les règles et règlements <b>en vigueur au moment de l’examen</b>. Les règlements de compétition (UVC) et les titres d’arbitre ont changé depuis : en cas de doute, vérifiez dans le Livre de l’arbitre de la saison en cours.</p>`;

function home(el, f){
  stopTimer();
  const stats = load(ST,{});
  let h = header(f) + `<div class="essentiel"><p>${f.resume}</p></div>` + NOTE;
  const run = load(RUN+f.id,null);
  if(run && run.ids && run.ids.every(id=>POOL[id]) && !run.done){
    h += `<div class="qbox resume"><b>Un questionnaire est en cours</b> (${Object.keys(run.rep).length} réponse(s) sur ${run.ids.length}).
      <div class="frow"><button class="btn pri" data-act="resume">Reprendre</button><button class="btn" data-act="abandon">Abandonner</button></div></div>`;
  }
  if(f.quiz.type==="exam"){
    const ids = f.quiz.q.map(q=>f.quiz.key+"#"+q.n);
    const done = ids.filter(id=>id in stats), ok = ids.filter(id=>stats[id]===1);
    h += `<div class="qbox"><h3>Choisissez un mode</h3>
      <button class="mode" data-act="train"><b>Entraînement</b><span>La correction et les explications s’affichent après chaque réponse.</span></button>
      <button class="mode" data-act="exam"><b>Examen</b><span>2 heures au chronomètre, correction et note à la fin.</span></button>
      <p class="muted">${done.length ? `Déjà répondu à ${done.length} question(s) sur ${ids.length}, dont ${ok.length} réussie(s).` : "Aucune réponse enregistrée pour ce sujet."}</p></div>`;
  } else {
    const nerr = errors().length, all = Object.keys(POOL), seen = all.filter(id=>id in stats), good = all.filter(id=>stats[id]===1);
    h += `<div class="qbox"><h3>Examen blanc (format actuel)</h3>
      <button class="mode" data-act="blanc-uvr"><b>Examen blanc UVR</b><span>15 QCM + 10 questions ouvertes sur les règles du jeu · 2 h · 24 points sur 30</span></button>
      <button class="mode" data-act="blanc-uvc"><b>Examen blanc UVC</b><span>15 QCM + 10 questions ouvertes sur les compétitions et la mission · 2 h · 24 points sur 30</span></button>
      <h3>Entraînement</h3>
      <button class="mode" data-act="rand-uvr"><b>20 questions au hasard · règles du jeu</b><span>Correction immédiate.</span></button>
      <button class="mode" data-act="rand-uvc"><b>20 questions au hasard · compétitions</b><span>Correction immédiate.</span></button>
      <button class="mode" data-act="errors" ${nerr?"":"disabled"}><b>Revoir mes erreurs (${nerr})</b><span>Les questions ratées lors de votre dernière réponse.</span></button>
      <p class="muted">Progression : ${seen.length} question(s) vues sur ${all.length}, ${good.length} réussies.${seen.length?` <button class="lnk" data-act="reset">Effacer ma progression</button>`:""}</p></div>`;
  }
  el.innerHTML = h;
  el.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>{
    const a=b.dataset.act, ids = f.quiz.type==="exam" ? f.quiz.q.map(q=>f.quiz.key+"#"+q.n) : null;
    if(a==="train") start(el,f,ids,false,f.titre);
    else if(a==="exam") start(el,f,ids,true,f.titre);
    else if(a==="blanc-uvr") start(el,f,pick("UVR",15,10),true,"Examen blanc UVR");
    else if(a==="blanc-uvc") start(el,f,pick("UVC",15,10),true,"Examen blanc UVC");
    else if(a==="rand-uvr") start(el,f,pick("UVR",16,4),false,"Entraînement · règles du jeu");
    else if(a==="rand-uvc") start(el,f,pick("UVC",16,4),false,"Entraînement · compétitions");
    else if(a==="errors") start(el,f,shuffle(errors()),false,"Mes erreurs");
    else if(a==="resume") render(el,f,load(RUN+f.id,null));
    else if(a==="abandon"){ drop(RUN+f.id); home(el,f); }
    else if(a==="reset"){ if(confirm("Effacer toute votre progression sur les quiz ?")){ drop(ST); home(el,f); } }
  });
}

function start(el, f, ids, exam, title){
  const run = {ids, exam, title, i:0, rep:{}, pts:{}, shown:{}, t0:Date.now(), done:false};
  save(RUN+f.id, run); render(el,f,run);
}

/* ---------------- questionnaire ---------------- */
function stopTimer(){ if(timer){ clearInterval(timer); timer=null; } }
const LIMIT = 2*3600*1000;

function correct(q, id, run){   // note d'une question (null si pas encore notée)
  if(q.o.length) return id in run.rep ? (run.rep[id]===q.a?1:0) : 0;
  return id in run.pts ? run.pts[id] : null;
}
function record(id, ok){ const s=load(ST,{}); s[id]=ok?1:0; save(ST,s); }

function bodyHTML(q){
  let h = `<div class="stem">${q.s.map(p=>`<p>${esc(p)}</p>`).join("")}</div>`;
  if(q.i) h += `<div class="qimg">${q.i.map(u=>`<img src="${u}" alt="Diagramme de la question">`).join("")}</div>`;
  return h;
}
function explHTML(q){
  let h = `<div class="expl">`;
  const flat = s=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
  if(q.r && !flat(q.e.join(" ")).includes(flat(q.r))) h += `<p class="ref">${q.o.length?"Référence":"Réponse attendue / référence"} : ${esc(q.r)}</p>`;
  h += q.e.map(p=>`<p>${esc(p)}</p>`).join("");
  if(q.t) h += `<p class="muted">Taux de réussite à l’examen : ${q.t} %</p>`;
  return h+`</div>`;
}

function render(el, f, run){
  stopTimer();
  if(!run) return home(el,f);
  if(run.done) return results(el,f,run);
  const id = run.ids[run.i], item = POOL[id], q = item.q;
  const revealed = !run.exam && (q.o.length ? id in run.rep : run.shown[id]);
  const answered = x => x in run.rep && run.rep[x]!=="";
  let h = `<div class="qz-run"><header class="qhead"><div><div class="kick">${esc(run.title)} · ${run.exam?"mode examen":"entraînement"}</div>
      <b>Question ${run.i+1} / ${run.ids.length}</b> <span class="muted">· ${fr(maxPts(q))} point${maxPts(q)>1?"s":""} · ${q.o.length?"QCM, une seule réponse":"question ouverte"}</span></div>
      ${run.exam?`<div class="clock" id="clock" aria-label="Temps restant"></div>`:""}</header>
    <div class="bar"><i style="width:${(Object.keys(run.rep).filter(answered).length/run.ids.length*100)}%"></i></div>
    <article class="qbox"><p class="src">${esc(item.label)}</p>${bodyHTML(q)}`;
  if(q.o.length){
    h += `<div class="opts" role="radiogroup">` + q.o.map(([l,t])=>{
      let c = run.rep[id]===l ? "sel" : "";
      if(revealed){ c = l===q.a ? "good" : (run.rep[id]===l ? "bad" : ""); }
      return `<button class="opt ${c}" data-l="${l}" role="radio" aria-checked="${run.rep[id]===l}" ${revealed?"disabled":""}><b>${l})</b><span>${esc(t)}</span></button>`;
    }).join("") + `</div>`;
    if(revealed) h += `<p class="verdict ${run.rep[id]===q.a?"ok":"ko"}">${run.rep[id]===q.a?"✔ Bonne réponse":"✘ Mauvaise réponse : la bonne réponse est "+q.a+")"}</p>` + explHTML(q);
  } else {
    h += `<label class="lbl" for="txt">Votre réponse (et sa justification)</label><textarea id="txt" rows="5" placeholder="Rédigez comme à l’examen : décision, justification, numéro d’article.">${esc(run.rep[id]||"")}</textarea>`;
    if(!run.exam){
      if(!revealed) h += `<div class="frow"><button class="btn" data-act="show">Voir le corrigé</button></div>`;
      else h += explHTML(q) + selfHTML(id, run);
    }
  }
  h += `</article>
    <div class="frow nav2"><button class="btn" data-act="prev" ${run.i?"":"disabled"}>← Précédente</button>
      <button class="btn pri" data-act="next">${run.i===run.ids.length-1?"Terminer":"Suivante →"}</button></div>
    <div class="grid-n">` + run.ids.map((x,k)=>{
      let c = answered(x)?"done":"";
      if(!run.exam){ const p=POOL[x].q; if(p.o.length && x in run.rep) c = run.rep[x]===p.a?"good":"bad"; else if(!p.o.length && x in run.pts) c = run.pts[x]>=1?"good":"bad"; }
      return `<button class="${c} ${k===run.i?"cur":""}" data-go="${k}" aria-label="Question ${k+1}">${k+1}</button>`; }).join("") + `</div>
    <div class="frow"><button class="lnk" data-act="end">Terminer maintenant</button><button class="lnk" data-act="quit">Quitter (reprise possible)</button></div></div>`;
  el.innerHTML = h;

  const persist = ()=>save(RUN+f.id, run);
  el.querySelectorAll(".opt").forEach(b=>b.onclick=()=>{
    run.rep[id]=b.dataset.l; persist();
    if(!run.exam) record(id, b.dataset.l===q.a);
    render(el,f,run);
  });
  const ta = el.querySelector("#txt");
  if(ta) ta.oninput=()=>{ if(ta.value.trim()) run.rep[id]=ta.value; else delete run.rep[id]; persist(); };
  el.querySelectorAll("[data-self]").forEach(b=>b.onclick=()=>{ run.pts[id]=+b.dataset.self; persist(); record(id, run.pts[id]>=1); render(el,f,run); });
  const go = k=>{ run.i=k; persist(); render(el,f,run); window.scrollTo(0,0); };
  el.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>go(+b.dataset.go));
  const finish = ask=>{
    const left = run.ids.filter(x=>!answered(x)).length;
    if(ask && left && !confirm(left+" question(s) sans réponse. Terminer quand même ?")) return;
    run.done=true; run.t1=Date.now(); persist(); results(el,f,run); window.scrollTo(0,0);
  };
  el.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>{
    const a=b.dataset.act;
    if(a==="prev") go(run.i-1);
    else if(a==="next"){ if(run.i===run.ids.length-1) finish(true); else go(run.i+1); }
    else if(a==="show"){ run.shown[id]=true; persist(); render(el,f,run); }
    else if(a==="end") finish(true);
    else if(a==="quit") home(el,f);
  });
  if(run.exam){
    const tick=()=>{
      const c=document.getElementById("clock"); if(!c){ stopTimer(); return; }
      const left=Math.max(0, run.t0+LIMIT-Date.now()), s=Math.floor(left/1000);
      c.textContent=Math.floor(s/3600)+":"+String(Math.floor(s/60)%60).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
      c.classList.toggle("low", s<600);
      if(!left){ stopTimer(); finish(false); }
    };
    timer=setInterval(tick,1000); tick();
  }
}

function selfHTML(id, run){
  const v = run.pts[id];
  return `<div class="self"><b>Notez-vous :</b> ` + [[0,"0"],[0.5,"0,5"],[1,"1"],[1.5,"1,5"]].map(([x,t])=>`<button class="btn ${v===x?"pri":""}" data-self="${x}">${t}</button>`).join("") +
    `<span class="muted">1,5 : décision et justification justes · 1 ou 0,5 : justification incomplète · 0 : décision fausse</span></div>`;
}

/* ---------------- résultats ---------------- */
function results(el, f, run){
  stopTimer();
  let pts=0, max=0, tocorrect=0;
  run.ids.forEach(id=>{ const q=POOL[id].q; max+=maxPts(q); const v=correct(q,id,run); if(v===null) tocorrect++; else pts+=v; });
  const pct = max? pts/max*100 : 0, need = Math.ceil(max*0.8*2)/2, ok = pts>=need;
  let h = `<div class="qz-run"><header class="fh"><div class="kick">${esc(run.title)}</div><h2>Résultat</h2></header>
    <div class="qbox score ${tocorrect?"":(ok?"ok":"ko")}"><div class="big">${fr(pts)} / ${fr(max)}</div>
    <p>${tocorrect ? `<b>Il reste ${tocorrect} question(s) ouverte(s) à noter</b> ci-dessous pour obtenir votre note définitive.` : (ok?"✔ Réussi":"✘ Pas encore")+` — ${Math.round(pct)} % (il faut 80 %, soit ${fr(need)} points).`}</p>
    <div class="frow"><button class="btn pri" data-act="home">Retour</button><button class="btn" data-act="redo">Refaire les questions manquées</button></div></div>
    <h3>Correction</h3><label class="chk"><input type="checkbox" id="onlybad"> N’afficher que les questions manquées ou à noter</label>`;
  run.ids.forEach((id,k)=>{
    const {q,label}=POOL[id], v=correct(q,id,run), good = v!==null && v>=1;
    h += `<article class="qbox corr ${v===null?"todo":(good?"good":"bad")}"><p class="src"><b>${k+1}.</b> ${esc(label)} — ${v===null?"à noter":fr(v)+" / "+fr(maxPts(q))}</p>${bodyHTML(q)}`;
    if(q.o.length) h += `<ul class="rev">` + q.o.map(([l,t])=>`<li class="${l===q.a?"good":(run.rep[id]===l?"bad":"")}"><b>${l})</b> ${esc(t)}${run.rep[id]===l?" <em>(votre réponse)</em>":""}</li>`).join("") + `</ul>`;
    else h += `<p class="mine"><b>Votre réponse :</b> ${run.rep[id]?esc(run.rep[id]):"<i>aucune</i>"}</p>`;
    h += explHTML(q) + (q.o.length?"":selfHTML(id,run).replace(/data-self/g,`data-q="${k}" data-self`)) + `</article>`;
  });
  el.innerHTML = h+`</div>`;
  run.ids.forEach(id=>{ const q=POOL[id].q; if(q.o.length) record(id, run.rep[id]===q.a); });
  const only = el.querySelector("#onlybad");
  only.checked = !!run.onlybad;
  const filter=()=>el.querySelectorAll(".corr.good").forEach(a=>a.hidden=only.checked);
  only.onchange=()=>{ run.onlybad=only.checked; save(RUN+f.id,run); filter(); }; filter();
  el.querySelectorAll("[data-self]").forEach(b=>b.onclick=()=>{
    const id=run.ids[+b.dataset.q]; run.pts[id]=+b.dataset.self; save(RUN+f.id,run); record(id, run.pts[id]>=1);
    const y=window.scrollY; results(el,f,run); window.scrollTo(0,y);
  });
  el.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>{
    if(b.dataset.act==="home"){ drop(RUN+f.id); home(el,f); window.scrollTo(0,0); }
    else {
      const bad = run.ids.filter(id=>{ const v=correct(POOL[id].q,id,run); return v===null || v<1; });
      if(!bad.length){ alert("Aucune question manquée : bravo !"); return; }
      start(el,f,shuffle(bad),false,"Questions manquées"); window.scrollTo(0,0);
    }
  });
}

/* une seule question, ouverte depuis le moteur de recherche : rien n'est modifié dans l'avancement */
function peek(el, f, n){
  const item = POOL[f.quiz.key+"#"+n];
  if(!item) return home(el,f);
  const q = item.q; let rep = null, shown = false;
  const draw = ()=>{
    let h = `<div class="qz-run"><div class="frow"><button class="btn" data-act="back">← Retour</button><a class="btn" href="#/${f.id}">Tout le sujet</a></div>
      <article class="qbox"><p class="src">${esc(item.label)}</p>${bodyHTML(q)}`;
    if(q.o.length) h += `<div class="opts">`+q.o.map(([l,t])=>{ const c = shown ? (l===q.a?"good":(l===rep?"bad":"")) : ""; return `<button class="opt ${c}" data-l="${l}" ${shown?"disabled":""}><b>${l})</b><span>${esc(t)}</span></button>`; }).join("")+`</div>`;
    if(shown){ if(q.o.length && rep) h += `<p class="verdict ${rep===q.a?"ok":"ko"}">${rep===q.a?"✔ Bonne réponse":"✘ Mauvaise réponse : la bonne réponse est "+q.a+")"}</p>`; h += explHTML(q); }
    else h += `<div class="frow"><button class="btn pri" data-act="show">Voir la réponse</button></div>`;
    el.innerHTML = h+`</article></div>`;
    el.querySelectorAll(".opt").forEach(b=>b.onclick=()=>{ rep=b.dataset.l; shown=true; draw(); });
    el.querySelectorAll("[data-act]").forEach(b=>b.onclick=()=>{ if(b.dataset.act==="show"){ shown=true; draw(); } else history.back(); });
  };
  draw();
}

window.QUIZ = {
  mount(el, f, F){ buildPool(F); home(el,f); },
  peek(el, f, F, n){ buildPool(F); stopTimer(); peek(el,f,n); },
  stop: stopTimer
};
})();
