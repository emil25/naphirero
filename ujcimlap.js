'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {canonicalLink,cleanExcerpt,match}=NHStories;
const labels={erdely:'Erdély',magyar:'Magyarország',vilag:'Világ',gazdasag:'Gazdaság',sport:'Sport',kultura:'Kultúra',tech:'Tech'};
let groups=[],articles=[],saved=JSON.parse(localStorage.getItem('napmap-saved')||'{}');
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const age=h=>(Date.now()-Date.parse(h.datum))/3600000;
const time=d=>new Date(d).toLocaleTimeString('hu-HU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Bucharest'});
const source=s=>[...new Set(s.map(h=>h.forras))];
const photo=h=>h?.kep?'<div class="image"><img loading="lazy" src="'+esc(h.kep)+'" alt=""></div>':'';
const meta=h=>'<div class="by"><span class="dot"></span>'+esc(h.forras)+' · '+time(h.datum)+pin(h)+'</div>';
const link=h=>'#cikk/'+encodeURIComponent(h.id);
const headline=(h,tag='h3')=>'<'+tag+'><a href="'+link(h)+'">'+esc(h.cim)+'</a></'+tag+'>';
const deck=h=>h.lead?'<p class="deck">'+esc(h.lead)+'</p>':'';
const coverage=s=>source(s).length>1?'<a class="cover" href="'+link(s[0])+'">'+source(s).length+' szerkesztőség ír róla ↗</a>':'';
const pin=h=>'<button class="pin" data-save="'+h.id+'" aria-label="'+(saved[h.id]?'Eltávolítás a mentettek közül':'Hír mentése')+'" aria-pressed="'+!!saved[h.id]+'">'+(saved[h.id]?'♥':'♡')+'</button>';
function cluster(rows){
 const result=[];
 for(const h of rows){let g=result.find(x=>x.some(a=>match(a,h)));if(g)g.push(h);else result.push([h])}
 return result;
}
function cards(key,n=5){
 return groups.filter(g=>g.some(h=>h.topic===key)).slice(0,n).map(g=>g.find(h=>h.topic===key)||g[0]);
}
function sectionTitle(title,tail='A szerkesztőség válogatása'){return '<div class="sectionHead"><h2>'+title+'</h2><span>'+tail+'</span></div>'}
function mini(h){return '<article class="mini">'+(h.kep?'<a href="'+link(h)+'">'+photo(h)+'</a>':'')+meta(h)+headline(h)+deck(h)+coverage(groups.find(g=>g.includes(h))||[h])+'</article>'}
function renderHero(){
 const skip=/kvíz|szinkronját|karácsonyról|kedvenc karácsonyi|reszkessetek/i;
 const editorial=groups.filter(g=>!skip.test(g[0].cim));
 const lead=editorial.find(g=>g.length>1&&g[0].kep)||editorial.find(g=>g[0].kep)||editorial[0]||groups[0],h=lead[0];
 const minis=editorial.filter(g=>g!==lead&&g[0].topic!=='sport').slice(0,2).map(g=>g[0]);
 const latest=groups.filter(g=>g!==lead&&!minis.includes(g[0])).slice(0,3);
 return '<section class="front"><article class="lead"><a class="leadImage" href="'+link(h)+'">'+photo(h)+'<span>'+(h.topic==='erdely'?'A nap Erdélyben':'A nap története')+'</span></a><div class="leadCopy">'+meta(h)+'<div class="kicker">'+esc(labels[h.topic]||'Hírek')+'</div>'+headline(h,'h1')+deck(h)+coverage(lead)+'</div></article>'+minis.map(mini).join('')+'<div class="latest" id="friss">'+latest.map(g=>'<article><time>'+time(g[0].datum)+'</time>'+headline(g[0])+'</article>').join('')+'</div></section>';
}
function local(){
 const a=cards('erdely',5);return a.length?'<section class="section local" id="erdely">'+sectionTitle('Erdély','Közeli ügyek, nagy összefüggések')+'<div class="localGrid">'+a.map((h,i)=>'<article class="'+(!i?'localLead':'')+'">'+(h.kep?'<a href="'+link(h)+'">'+photo(h)+'</a>':'')+meta(h)+headline(h)+coverage(groups.find(g=>g.includes(h))||[h])+'</article>').join('')+'</div></section>':'';
}
function digest(){
 const pool=groups.slice(0,80),chosen=[],used=new Set();
 for(const g of pool){const t=g[0].topic;if(!used.has(t)){used.add(t);chosen.push(g)}}
 for(const g of pool)if(chosen.length<5&&!chosen.includes(g))chosen.push(g);
 return '<section class="section digest" id="otperc">'+sectionTitle('A nap öt percben','5 ügy · több nézőpont')+'<div class="digestGrid">'+chosen.slice(0,5).map((g,i)=>'<article><b>0'+(i+1)+'</b>'+meta(g[0])+headline(g[0])+coverage(g)+'</article>').join('')+'</div></section>';
}
function changed(){
 const shared=groups.filter(g=>g.length>1).sort((a,b)=>b.length-a.length||Date.parse(b[0].datum)-Date.parse(a[0].datum)).slice(0,3);
 if(!shared.length)return '';
 return '<section class="changed" id="valtozas">'+sectionTitle('Mi változott azóta?','Több szerkesztőség frissítései egy történetben')+'<div class="changedGrid">'+shared.map(g=>'<article><div class="changedSources">'+source(g).map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>'+headline(g[0])+'<p>'+g.length+' kapcsolódó cikk · legutóbbi frissítés '+time(g[0].datum)+'</p><a class="cover" href="'+link(g[0])+'">A történet és a források ↗</a></article>').join('')+'</div></section>';
}
function desk(key){
 const a=cards(key,5);if(!a.length)return '';
 const title=labels[key];return '<section class="desk '+(key==='magyar'?'hu':'')+'" id="'+key+'">'+sectionTitle(title,key==='vilag'?'A határokon túl':'Fontos ügyek, különböző nézőpontok')+'<article class="deskLead">'+(a[0].kep?'<a href="'+link(a[0])+'">'+photo(a[0])+'</a>':'')+'<div>'+meta(a[0])+headline(a[0])+deck(a[0])+coverage(groups.find(g=>g.includes(a[0]))||[a[0]])+'</div></article><div class="deskRows">'+a.slice(1).map(h=>'<article><time>'+time(h.datum)+'</time><div>'+meta(h)+headline(h)+coverage(groups.find(g=>g.includes(h))||[h])+'</div></article>').join('')+'</div></section>';
}
function wide(key,title,cls){
 const a=cards(key,4);return a.length?'<section class="wideBand '+cls+'" id="'+key+'">'+sectionTitle(title,'A fontosabb fejlemények')+'<div class="wideGrid">'+a.map(h=>'<article>'+(h.kep?'<a href="'+link(h)+'">'+photo(h)+'</a>':'')+meta(h)+headline(h)+coverage(groups.find(g=>g.includes(h))||[h])+'</article>').join('')+'</div></section>':'';
}
function home(){
 return renderHero()+local()+digest()+changed()+'<div class="duo">'+desk('magyar')+desk('vilag')+'</div>'+wide('gazdasag','Pénztárca','money')+wide('sport','Pályán','field')+wide('kultura','Kultúra','culture')+wide('tech','Tudomány és technológia','science')+roman();
}
let ro=[],roLoading=true;
const original=h=>'<div><small>ROMÁN EREDETIBEN · '+esc(h.forras)+'</small><p lang="ro">'+esc(h.originalTitle)+'</p><a class="cover" target="_blank" rel="noopener noreferrer" href="'+esc(canonicalLink(h.link))+'">Eredeti cikk megnyitása ↗</a></div>';
function roman(){
 return '<section class="press" id="roman">'+sectionTitle('Román sajtó magyarul','A fordítás mellett ott az eredeti cikk')+'<div class="pressGrid">'+(ro.length?ro.slice(0,3).map(h=>'<article>'+meta(h)+headline(h)+deck(h)+original(h)+'</article>').join(''):'<p class="deck">'+(roLoading?'A román lapok friss címei érkeznek…':'A lapszemle most nem érhető el.')+'</p>')+'</div></section>';
}
function reader(id){
 const g=groups.find(s=>s.some(h=>h.id===id))||[...ro.map(h=>[h])].find(s=>s[0].id===id);
 if(!g)return '<div class="empty">Ez a hír már nem érhető el a friss válogatásban. <a href="/ujcimlap">Vissza a címlapra ↗</a></div>';
 const h=g.find(x=>x.id===id)||g[0],others=g.filter(x=>x!==h);
 return '<article class="reader"><a class="readerBack" href="/ujcimlap">← NapHíre címlap</a><div class="kicker">'+esc(labels[h.topic]||'Román sajtó magyarul')+'</div>'+meta(h)+'<h1>'+esc(h.cim)+'</h1>'+deck(h)+photo(h)+(h.originalTitle?original(h):'<a class="cover" target="_blank" rel="noopener noreferrer" href="'+esc(canonicalLink(h.link))+'">Eredeti cikk megnyitása ↗</a>')+(others.length?'<section class="readerSources"><h2>Ugyanerről írnak</h2>'+others.map(x=>'<article>'+meta(x)+headline(x)+deck(x)+(x.originalTitle?original(x):'<a class="cover" target="_blank" rel="noopener noreferrer" href="'+esc(canonicalLink(x.link))+'">Eredeti cikk ↗</a>')+'</article>').join('')+'</section>':'')+'</article>';
}
function render(){const route=decodeURIComponent(location.hash.slice(1));$('#page').innerHTML=route.startsWith('cikk/')?reader(route.slice(5)):home();document.title=route.startsWith('cikk/')?'NapHíre — Cikk':'NapHíre — A nap térképe'}
function refresh(){
 fetch('/api/iranytu').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
 articles=data.items.filter(h=>age(h)<48&&age(h)>-.1);groups=cluster(articles).sort((a,b)=>a[0].datum<b[0].datum?1:-1);
 $('#status').textContent='Frissítve '+new Date(data.at).toLocaleTimeString('hu-HU',{hour:'2-digit',minute:'2-digit'})+' · 8 szerkesztőség';
 $('#today').textContent=new Date().toLocaleDateString('hu-HU',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
 $('#savedCount').textContent=Object.keys(saved).length||'';render();
 }).catch(()=>$('#status').textContent='A korábbi hírek megjelenítése');
}
function search(){
 const d=$('#panel');d.innerHTML='<div class="panelTop"><h2>Keresés a hírek között</h2><button data-close>Bezárás ×</button></div><form><input type="search" placeholder="Téma, név, település…" autofocus></form><div id="results"></div>';d.showModal();
 d.querySelector('input').oninput=e=>{const q=fold(e.target.value.trim());$('#results').innerHTML=!q?'':articles.filter(h=>fold(h.cim+' '+h.lead+' '+h.forras).includes(q)).slice(0,25).map(h=>'<a class="result" href="'+link(h)+'">'+meta(h)+esc(h.cim)+'</a>').join('')};
}
function showSaved(){
 const d=$('#panel'),items=Object.values(saved).flatMap(g=>Array.isArray(g)?g:[]).filter(Boolean);
 d.innerHTML='<div class="panelTop"><h2>Mentett hírek</h2><button data-close>Bezárás ×</button></div>'+(items.length?items.map(h=>'<a class="result" href="'+link(h)+'">'+meta(h)+esc(h.cim)+'</a>').join(''):'<p>Még nem mentettél el hírt. A címsor melletti ♡ gombbal tudsz hozzáadni.</p>');d.showModal();
}
document.addEventListener('click',e=>{
 const save=e.target.closest('[data-save]');if(save){e.preventDefault();e.stopPropagation();const id=save.dataset.save;if(saved[id])delete saved[id];else saved[id]=groups.find(g=>g.some(h=>h.id===id))||[...ro.map(h=>[h])].find(g=>g.some(h=>h.id===id));localStorage.setItem('napmap-saved',JSON.stringify(saved));$('#savedCount').textContent=Object.keys(saved).length||'';save.textContent=saved[id]?'♡':'♥';save.setAttribute('aria-pressed',String(!!saved[id]));return}
 if(e.target.closest('[data-action="saved"]'))return showSaved();
 if(e.target.closest('[data-action="search"]'))return search();
 if(e.target.closest('[data-close]'))$('#panel').close();
 if(e.target===$('#panel'))$('#panel').close();
});
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#cikk/')){if($('#panel').open)$('#panel').close();render();window.scrollTo(0,0)}else{const target=decodeURIComponent(location.hash.slice(1));if(target){document.getElementById(target)?.scrollIntoView({behavior:'smooth',block:'start'})}else render()}});
$('#nav').innerHTML='<a href="/ujcimlap">AZ ÚJ CÍMLAP</a><a href="#erdely">ERDÉLY</a><a href="#magyar">MAGYARORSZÁG</a><a href="#vilag">VILÁG</a><a href="#gazdasag">GAZDASÁG</a><a href="#sport">SPORT</a><a href="#kultura">KULTÚRA</a><a href="#tech">TECH</a><a href="#roman">ROMÁN SAJTÓ</a><a href="#otperc">5 PERC</a>';
$('#today').textContent=new Date().toLocaleDateString('hu-HU',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
fetch('/api/roman-sajto').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{ro=d.items||[];roLoading=false;if(!location.hash.startsWith('#cikk/'))render()}).catch(()=>{roLoading=false;if(!location.hash.startsWith('#cikk/'))render()});
refresh();setInterval(()=>{if(!document.hidden)refresh()},300000);
