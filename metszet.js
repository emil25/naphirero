'use strict'
const $=s=>document.querySelector(s),esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const names={erdely:'Erdély',magyar:'Magyarország',vilag:'Világ',gazdasag:'Gazdaság',sport:'Sport',kultura:'Kultúra',tech:'Tech',roman:'Román sajtó magyarul',trend:'Mi pörög most?',digest:'Ma 5 percben'}
const saved=JSON.parse(localStorage.metszet||'{}'),modal=$('dialog'),body=$('dialog div')
let news=[],sets=[]
$('time').textContent=new Date().toLocaleDateString('hu-HU',{month:'long',day:'numeric',weekday:'long'})
function source(h){
 const url=NHStories.canonicalLink(h.link)
 let host
 try{host=new URL(url).hostname}catch{return esc(h.forras)}
 return `<a class="source" href="${esc(url)}" target="_blank" rel="noopener"><img alt="" width="22" height="22" loading="lazy" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64" onerror="this.remove()">${esc(h.forras)} ↗</a>`
}
const group=h=>sets.find(g=>g.includes(h))||[h]
const sources=h=>[...new Map(group(h).map(x=>[x.forras,x])).values()]
function tile(h,kind=''){
 if(!h)return ''
 const photo=h.kep&&kind!=='line'
 return `<article class="${kind}"><a href="#read/${encodeURIComponent(h.id)}">${photo?`<img class="pic" loading="${kind==='cover'?'eager':'lazy'}" src="${esc(h.kep)}" alt="" onerror="this.remove()">`:''}<div><small>${esc(h.forras)} &nbsp; ${new Date(h.datum).toLocaleTimeString('hu-HU',{hour:'2-digit',minute:'2-digit'})}</small><h3>${esc(h.cim)}</h3>${kind==='feature'&&h.lead?'<p>'+esc(h.lead)+'</p>':''}</div></a></article>`
}
const list=(a,k='')=>a.map(h=>tile(h,k)).join('')
const bar=h=>'<aside>'+sources(h).map(source).join('')+'</aside>'
function edition(){
 const active=[],used=new Set()
 const pool=sets.filter(g=>g[0]?.cim).sort((a,b)=>score(b)-score(a))
 function score(g){return sources(g[0]).length*3+Number(g.some(x=>x.topic==='erdely'))*2+(Date.parse(g[0].datum)-Date.now())/3600000}
 function take(n,filter=()=>true){
 return pool.filter(g=>!used.has(g)&&filter(g)).slice(0,n).map(g=>{used.add(g);return g.find(x=>x.kep)||g[0]})}
 const lead=take(1,g=>sources(g[0]).length>1&&g.some(x=>x.kep))[0]||take(1)[0]
 if(!lead){$('main').innerHTML='Nincs elérhető hír. <a href="/metszet">Újrapróbálom</a>';return}
 const hot=take(3,g=>sources(g[0]).length>1)
 const side=take(2,g=>g.some(x=>x.kep&&x.topic==='erdely'))
 side.push(...take(2-side.length,g=>g.some(x=>x.kep)))
 function section(key,html){
 if(!html)return ''
 active.push(key)
 return `<section id="${key}"><h2>${names[key]}</h2>${html}</section>`
 }
 function desk(key,n,layout){
 const a=take(n,g=>g.some(x=>x.topic===key))
 return a.length?section(key,layout(a)):''}
 const flow=(a,c)=>'<div class="'+c+'">'+a+'</div>'
 const spread=([h,...a])=>flow(tile(h,'feature')+(a.length?flow(list(a,'row'),'stack'):''),'spread')
 $('main').innerHTML=flow('<div><strong>A nap témája</strong>'+tile(lead,'cover')+bar(lead)+'</div>'+(side.length?flow(list(side,'minor'),'stack'):''),'opening')+
 desk('erdely',4,spread)+
 section('trend',hot.length?flow(hot.map(h=>'<div>'+tile(h,'shade')+bar(h)+'</div>').join(''),'flex'):'')+
 desk('magyar',4,([h,...a])=>flow(tile(h,'banner')+list(a,'line'),'index'))+
 desk('vilag',3,a=>flow(list(a,'shade'),'panorama'))+
 section('digest',flow(list(take(5),'line'),'digest'))+
 desk('gazdasag',4,([h,...a])=>flow(tile(h,'row')+flow(list(a,'line'),'stack'),'money'))+
 desk('sport',3,([h,...a])=>tile(h,'banner')+flow(list(a,'row'),'flex'))+
 desk('kultura',3,a=>flow(list(a),'gallery'))+
 desk('tech',4,a=>flow(list(a,'row'),'matrix'))
 $('nav').innerHTML=active.map(k=>'<a href="#'+k+'">'+names[k]+'</a>').join('')
 route()
}
function route(){
 const id=location.hash.slice(1)
 if(!id.startsWith('read/')){modal.close();document.getElementById(id)?.scrollIntoView();return}
 const key=decodeURIComponent(id.slice(5)),h=news.find(x=>String(x.id)===key)||saved[key]
 if(!h)return
 body.innerHTML='<button id="save">'+(saved[key]?'♥ Mentve':'♡ Mentés')+'</button><h2>'+esc(h.cim)+'</h2><p>'+esc(h.lead)+'</p>'+group(h).map(x=>'<div class="report">'+source(x)+'<h3>'+esc(x.originalTitle||x.cim)+'</h3></div>').join('')
 $('#save').onclick=()=>{if(saved[key])delete saved[key];else saved[key]=h;localStorage.metszet=JSON.stringify(saved);route()}
 modal.showModal()
}
window.onhashchange=route
$('#close').onclick=()=>modal.close()
modal.onclose=()=>{if(location.hash.startsWith('#read/'))history.replaceState(null,'',location.pathname)}
$('#find').onclick=()=>{
 body.innerHTML='<input placeholder="Keresés a hírekben"><div id="results"></div>'
 modal.showModal()
 $('input').oninput=e=>$('#results').innerHTML=list(news.filter(h=>h.cim.toLowerCase().includes(e.target.value.toLowerCase())).slice(0,20),'line')
}
$('#saved').onclick=()=>{body.innerHTML=list(Object.values(saved),'line')||'Még nincs mentett hír.';modal.showModal()}
fetch('/api/iranytu').then(r=>r.json()).then(d=>{
 news=d.items.filter(h=>h.cim&&/[a-záéíóöőúüű]{3}/i.test(h.cim)&&Date.now()-Date.parse(h.datum)<172800000).sort((a,b)=>Date.parse(b.datum)-Date.parse(a.datum))
 for(const h of news){const g=sets.find(a=>NHStories.match(a[0],h));if(g)g.push(h);else sets.push([h])}
 edition()
 return fetch('/api/roman-sajto').then(r=>r.json()).then(d=>{
 const ro=(d.items||[]).slice(0,4)
 if(!ro.length)return
 news.push(...ro)
 $('main').insertAdjacentHTML('beforeend','<section id="roman"><h2>'+names.roman+'</h2><div class="matrix">'+ro.map(h=>'<div>'+tile(h,'line')+source(h)+'<p lang="ro">'+esc(h.originalTitle)+'</p></div>').join('')+'</div></section>')
 $('nav').insertAdjacentHTML('beforeend','<a href="#roman">Román sajtó</a>')
 if(location.hash==='#roman'||location.hash.startsWith('#read/'))route()
 }).catch(()=>{})
}).catch(()=>{$('main').innerHTML='<a href="/metszet">A hírek betöltése nem sikerült. Újrapróbálom ↗</a>'})
