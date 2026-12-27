'use strict';
const $ = selector => document.querySelector(selector);
const page = $('#page'), dialog = $('#panel');
const {canonicalLink, cleanExcerpt, summaryFor, match} = NHStories;
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const paths = {
  history:'M3 4v6h6M3 10a9 9 0 1 1 2 8M12 7v5l4 2',
  bell:'M5 10a7 7 0 0 1 14 0v3l2 4H3l2-4ZM10 20a2.3 2.3 0 0 0 4 0M12 2V1',
  compare:'M3 4h7v16H3zM14 4h7v16h-7zM5.5 8h2m9 0h2m-13 4h2m9 0h2',
  sun:'M2 17h20M6 17a6 6 0 1 1 12 0M12 3v4M2 7l3 3m17-3-3 3M5 21h14',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
  save:'M5 4q0-1 1-1h12q1 0 1 1v17l-7-5-7 5Z',
  menu:'M2 5h20M2 12h20M2 19h20', time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  next:'M4 12h16m-7-7 7 7-7 7',close:'M5 5l14 14M5 19 19 5',back:'M20 12H4m7-7-7 7 7 7',
  share:'M8 8H5v13h14V8h-3M12 14V2m-5 5 5-5 5 5', flash:'M14 2 4 14h7l-1 8 10-12h-7Z'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
document.querySelectorAll('[data-icon]').forEach(n => n.outerHTML=icon(n.dataset.icon));
const labels = {cimlap:'Címlap',erdely:'Erdély',magyar:'Magyarország',vilag:'Világ',gazdasag:'Gazdaság',sport:'Sport',kultura:'Kultúra',tech:'Tech',friss:'Legfrissebb',eletmod:'Életmód',velemeny:'Vélemény',mentett:'Mentett hírek',otperc:'Ma 5 percben',trend:'Mi pörög most?',figyelo:'Figyelő',tukor:'Sajtótükör'};
Object.assign(labels,{roman:'Román sajtó magyarul',valtozasok:'Mi változott azóta?'});
const categories = ['erdely','magyar','vilag','gazdasag','sport','kultura','tech'];
const navLink = key => `<a href="#${key}">${labels[key]}</a>`;
$('#nav').innerHTML = ['cimlap',...categories].map(navLink).join('');
const date = (d,opts) => new Date(d).toLocaleString('hu-HU',{timeZone:'Europe/Bucharest',...opts});
const day = d=>date(d,{month:'short',day:'numeric'});
const time = d=>date(d,{hour:'2-digit',minute:'2-digit'});
const stamp = d=>(day(d)===day(Date.now())?'':day(d)+' ')+time(d);
const age = h=>(Date.now()-Date.parse(h.datum))/3600000;
const read = (key,otherwise)=>{try{return JSON.parse(localStorage.getItem('iranytu-'+key))??otherwise}catch{return otherwise}};
function write(key,value){
  try{localStorage.setItem('iranytu-'+key, JSON.stringify(value));return true}catch{return false}
}
let saved=read('saved',{}), settings={}, stories=[], byId=new Map(), latest=[],ranked=[], front, pending, timer;
const react = (k,fn)=>document.querySelectorAll(k).forEach(fn);
const route = ()=>location.hash.slice(1)||'cimlap';
const articleURL = h => '#cikk/'+h.id;
const sourceNames = story => [...new Set(story.map(h=>h.forras))];
const matchesTopic=(story,key)=>story.some(h=>h.topic===key);
const best = s=>s.find(h=>h.kep)||s[0];
// Only combine reports when each pair describes the event, not just the same person.
function groupReports(rows){
  const ignored=new Set('magyar erdely romani korman elnoke peter orban trump szerint lehet frissi mondta miatt jelent erkeze video ilyen olyan akkor tavaly szeren karacs iden ujabb utan egyik masik kozott eddig'.split(' ').map(w=>w.slice(0,6)));
  const terms=text=>new Set((fold(text).match(/[a-z0-9]{3,}/g)||[])
    .filter(w=>w.length>=5||/^(aur|psd|pnl|mnb|dna|usa|nato|uefa)$/.test(w))
    .map(w=>w.slice(0,6)).filter(w=>!ignored.has(w)));
  const index=new Map(),frequency=new Map();
  for(const h of rows){
    const title=terms(h.cim),full=terms(h.cim+' '+h.lead);
    for(const k of full)frequency.set(k,(frequency.get(k)||0)+1);
    index.set(h,{title,full});
  }
  function same(a,b){
    if(match(a,b))return true;
    if(a.forras===b.forras||Math.abs(Date.parse(a.datum)-Date.parse(b.datum))>16*3600000)return false;
    const x=index.get(a),y=index.get(b);
    const shared=[...x.full].filter(k=>y.full.has(k)&&frequency.get(k)<=Math.max(5,rows.length*.075));
    if(shared.length<3)return false;
    const common=shared.filter(k=>x.title.has(k)&&y.title.has(k));
    return common.length>=3 || (shared.length>=5&&common.length>=2);
  }
  const groups=[];
  for(const h of rows){
    const s=groups.find(g=>g.every(a=>same(a,h)));
    if(s)s.push(h);else groups.push([h]);
  }
  return groups;
}
function build(snapshot){
  const disabled=new Set(settings.forrasokKi||[]);
  const rows=snapshot.items.filter(h=>!disabled.has(h.forras)&&age(h)<48&&age(h)>-.1&&canonicalLink(h.link));
  if(!rows.length)throw Error('Üres válogatás');
  for(const h of rows) h.lead=cleanExcerpt(h.lead);
  const groups=groupReports(rows);
  const pin = [settings.kiemeltTema,settings.kiemeltTemaErdely].find(p=>p?.aktiv&&p.cim&&canonicalLink(p.link)&&
    (p===settings.kiemeltTema||rows.some(h=>canonicalLink(h.link)===canonicalLink(p.link)))&&!disabled.has(p.forras));
  let pinned;
  if(pin){
    const link=canonicalLink(pin.link);
    pinned=groups.find(g=>g.some(h=>canonicalLink(h.link)===link));
    const original=pinned?.find(h=>canonicalLink(h.link)===link);
    const h={...original,link,cim:pin.cim,lead:pin.lead||original?.lead||'',kep:canonicalLink(pin.kep)||original?.kep,forras:pin.forras||original?.forras||new URL(link).hostname,topic:original?.topic||(pin===settings.kiemeltTemaErdely?'erdely':'magyar'),id:original?.id||'pin-'+encodeURIComponent(link)};
    if(!pinned){pinned=[];groups.unshift(pinned)}
    else pinned.splice(pinned.indexOf(original),1);
    pinned.unshift(h);
  }
  huGroups=groups;
  indexStories();
  latest=groups.filter(g=>g[0].datum).sort((a,b)=>Date.parse(b[0].datum)-Date.parse(a[0].datum));
  function score(s){
    const h=s[0],local=s.some(a=>a.geo==='erdely');
    const important=/parlament|kormány|miniszter|szavaz|választ|költségvetés|háború|elnök|bíróság|Románia|RMDSZ|kórház|iskola|tűzszünet|polgármester/i.test(h.cim);
    return 12*(sourceNames(s).length-1)+(local?5:0)+(important?7:0)+(best(s).kep?4:0)
      - Math.max(age(h)||0,0)*.9 - (['sport','eletmod','velemeny'].includes(h.topic)?9:0);
  }
  ranked=[...groups].sort((a,b)=>score(b)-score(a));
  front = pinned || ranked.find(s=>best(s).kep && age(s[0])<24) || ranked[0];
  $('#status').textContent='Frissítve '+stamp(snapshot.at)+' · '+new Set(rows.map(h=>h.forras)).size+' forrás';
  $('#today').textContent=date(Date.now(),{year:'numeric',month:'long',day:'numeric',weekday:'long'});
}
const byline=h=>`<span class="by">${esc(h.forras)}${h.datum?' <em>·</em> '+stamp(h.datum):''}</span>`;
const photo=(h,priority=false)=> h.kep?`<img class="photo" src="${esc(h.kep)}" loading="${priority?'eager':'lazy'}" fetchpriority="${priority?'high':'auto'}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:'';
const label=h=>`<span class="label">${esc(labels[h.topic]||'Hírek')}</span>`;
function bookmark(h){
  const active=!!saved[h.id];
  return `<button data-save="${esc(h.id)}" class="bookmark" aria-pressed="${active}" aria-label="${active?'Mentés törlése':'Mentés'}" title="${active?'Eltávolítás':'Mentés'}">${icon('save')}</button>`;
}
const headline=(h,tag='h3')=>`<${tag}><a href="${articleURL(h)}">${esc(h.cim)}</a></${tag}>`;
const excerpt=h=>h.lead&&h.lead!==h.cim?`<p>${esc(h.lead)}</p>`:'';
const picture=(h,high)=>h.kep?`<a href="${articleURL(h)}" tabindex="-1" aria-hidden="true">${photo(h,high)}</a>`:'';
function coverage(s){
  const sources=sourceNames(s);
  if(sources.length<2)return '';
  return `<a class="coverage" href="${articleURL(s[0])}"><span>${sources.slice(0,4).map(n=>`<img src="https://www.google.com/s2/favicons?domain=${new URL(s.find(h=>h.forras===n).link).hostname}&amp;sz=32" alt="" onerror="this.remove()">`).join('')}</span>${sources.length} forrás összevetése ${icon('next')}</a>`;
}
function tile(s,cls='',high=false,key){
  const h=key?best(s.filter(a=>a.topic===key)):best(s);
  return `<article class="tile ${cls}">${picture(h,high)}<div><div class="meta">${label(h)}${byline(h)}${bookmark(h)}</div>${headline(h)}${cls==='feature'?excerpt(h):''}${coverage(s)}</div></article>`;
}
// Follow a name, place or phrase locally, keeping each article ID only once.
let watches=read('watches',[]), filterWatch='', mirrorIndex=0, newsFilter='all';
const watchText=h=>fold(h.cim+' '+h.lead);
const matchesWatch=(h,query)=>watchText(h).includes(fold(query));
const watched=(h,filter='')=>watches.some(w=>(!filter||w.term===filter)&&matchesWatch(h,w.term));
const freshWatch=h=>watches.some(w=>matchesWatch(h,w.term)&&!w.seen.includes(h.id));
function signalCount(){
  const n=stories.flat().filter(freshWatch).length;
  $('#unseen').textContent=n||'';
  $('.watchLink').setAttribute('aria-label',n?'Figyelő, '+n+' új cikk':'Figyelő');
}
function setWatches(next){
  if(!write('watches',next)){
    notify('A böngésző nem engedte a mentést.');
    return false;
  }
  watches=next;
  signalCount();
  return true;
}
function addWatch(term){
  term=term.trim().replace(/\s+/g,' ');
  if(term.length<3||term.length>60)return notify('Adj meg 3–60 karaktert.');
  const known=watches.find(w=>fold(w.term)===fold(term));
  if(!known&&!setWatches([...watches,{term,seen:[]}]))return;
  filterWatch=known?.term||term;
  dialog.close();
  if(route()==='figyelo')render();else location.hash='figyelo';
  if(!known)notify('A Figyelő mostantól keresi ezt a kifejezést.');
}
function watchPage(){
  const rows=stories.flat().filter(h=>watched(h,filterWatch)).sort((a,b)=>Date.parse(b.datum)-Date.parse(a.datum));
  const suggested=['Kolozsvár','Marosvásárhely','Csíkszereda','RMDSZ','költségvetés','Bukarest','Székelyföld','Kijev','Nagyvárad','Brassó','Sepsiszentgyörgy']
    .filter(term=>!watches.some(w=>fold(w.term)===fold(term))&&latest.some(s=>s.some(h=>matchesWatch(h,term)))).slice(0,5);
  const unread=rows.filter(freshWatch).length;
  return `<section class="list watch">
    <div class="watchHead"><h1>${icon('bell')} Figyelő</h1>
    <p>Kövess egy települést, nevet vagy témát. A címekben és a bevezetőkben keresünk, ékezet nélkül is.</p>
    <form id="follow"><input name="term" placeholder="Például Kolozsvár" aria-label="Követendő kifejezés" required minlength="3" maxlength="60"><button class="out">+ Követés</button></form>
    ${suggested.length?`<div class="suggest">${suggested.map(x=>`<button data-follow="${esc(x)}">+ ${esc(x)}</button>`).join('')}</div>`:''}
    <small>A követések ebben a böngészőben maradnak. Az új találatokat az oldal megnyitásakor és a hírek frissítésekor jelezzük.</small></div>
    ${watches.length?`<div class="chips"><button data-filter="" aria-pressed="${!filterWatch}">Mind</button>
    ${watches.map((w,i)=>`<span><button data-filter="${i}" aria-pressed="${w.term===filterWatch}">${esc(w.term)}</button><button data-remove="${i}" aria-label="Követés törlése – ${esc(w.term)}">${icon('close')}</button></span>`).join('')}</div>
    <div class="watchStatus"><strong>${rows.length} cikk · ${unread} új</strong>${unread?'<button data-action="read">Megjelölés olvasottként</button>':''}</div>
    ${rows.length?rows.map(h=>`<article class="entry">${picture(h)}<div><div class="meta">${freshWatch(h)?'<b class="flag">Új</b>':''}${byline(h)}${bookmark(h)}</div>${headline(h,'h2')}${coverage(byId.get(h.id))}</div></article>`).join(''):'<p>Most nincs találat a friss válogatásban. A követés aktív marad.</p>'}`:
    '<p>A követéshez válassz a fenti javaslatok közül, vagy írj be saját kifejezést.</p>'}</section>`;
}
function updateWatch(btn){
  const {filter,remove,follow,action}=btn.dataset;
  if(follow!==undefined)return addWatch(follow);
  if(filter!==undefined)filterWatch=watches[filter]?.term||'';
  else if(remove!==undefined){
    if(!setWatches(watches.filter((_,i)=>i!==Number(remove))))return;
    filterWatch='';
  }else if(action==='read'){
    const rows=stories.flat().filter(h=>watched(h,filterWatch));
    setWatches(watches.map(w=>({...w,seen:[...new Set([...w.seen,...rows.filter(h=>matchesWatch(h,w.term)).map(h=>h.id)])].slice(-1500)})));
  }
  render();
}
function compareWords(reports){
  const counts=new Map();
  const tokens=text=>text.split(/(\p{L}[\p{L}\p{M}-]*)/gu);
  const excluded=new Set('szerint ugyanakkor amikor olyan amely hanem pedig miatt sokan olyan lenne lehet egyutt kozott elott azert akkor ezzel utan video frissitve'.split(' '));
  for(const h of reports){
    const words=new Set(tokens(h.cim).map(fold).filter(w=>/^\p{L}/u.test(w)&&w.length>=5&&!excluded.has(w)));
    for(const word of words)counts.set(word,(counts.get(word)||0)+1);
  }
  const highlight=text=>tokens(text).map(w=>counts.get(fold(w))>=2?`<mark>${esc(w)}</mark>`:esc(w)).join('');
  return {highlight,hasShared:[...counts.values()].some(n=>n>1)};
}
function mirrors(){
  return ranked.filter(s=>sourceNames(s).length>1);
}
function compare(s,compact=false){
  const unique=[...new Map([...s].reverse().map(h=>[h.forras,h])).values()];
  const reports=unique.sort((a,b)=>Date.parse(a.datum)-Date.parse(b.datum));
  const {highlight,hasShared}=compareWords(reports);
  return `<div class="compareBody">
    <div class="comparison">${reports.map((h,i)=>`<article>
    <div class="paper"><strong>${esc(h.forras)}</strong><time>${h.datum?stamp(h.datum):''}</time></div>
    <h3><a href="${articleURL(h)}">${highlight(h.cim)}</a></h3>${excerpt(h)}${h.originalTitle?roOriginal(h):''}
    <div class="paperLinks">${original(h)}${bookmark(h)}</div></article>`).join('')}</div>
    <div class="caption"><small>${hasShared?'<mark>Kiemelve</mark> a több lap címében is szereplő szavak. ':' '}${reports.length} lap, laponként a legutóbbi cikk.</small>
    ${compact?more('tukor','Összes összevetés'):''}</div></div>`;
}
function mirrorStrip(groups){
  if(!groups.length)return '';
  const position=mirrorIndex%groups.length;
  return `<section class="mirror"><div class="mirrorHead"><h2><a href="#tukor">${icon('compare')}Sajtótükör</a></h2>
  ${groups.length>1?`<div><button data-step="-1" aria-label="Előző történet">${icon('back')}</button><span>${position+1} / ${groups.length}</span><button data-step="1" aria-label="Következő történet">${icon('next')}</button></div>`:''}</div>
  ${compare(groups[position],true)}</section>`;
}
function mirrorPage(){
  const rows=mirrors();
  return `<section class="mirrorPage"><h1>Sajtótükör</h1><p>Ugyanaz az ügy különböző lapokban, közlési sorrendben. A párosítás automatikus.</p>
  ${rows.length?rows.map(s=>`<section class="mirror">${compare(s)}</section>`).join(''):empty('Még nincs több lapban megjelent történet.')}</section>`;
}
let mirrorPool=[],newsPool=[];
function newsRail(){
  const items=newsPool.map(s=>newsFilter==='all'?s:s.filter(h=>h.geo===newsFilter)).filter(s=>s.length).slice(0,5);
  return `<h2><i></i>Legfrissebb</h2><div class="filters">${['all','erdely','magyar','vilag'].map((key,i)=>`<button data-news="${key}" aria-pressed="${newsFilter===key}">${['Mind','Erdély','Magyarország','Világ'][i]}</button>`).join('')}</div>
    <div class="railEntries">${items.length?stream(items):'<p>Most nincs újabb hír ebből a térségből.</p>'}</div>${more('friss','Minden friss hír')}`;
}

function hero(s){
  const h=s[0];
  const main=h.kep||!h.datum?h:best(s);
  return `<article class="hero"><span class="leadmark">${icon('sun')} A nap témája</span>${picture(main,true)}<div class="leadcopy">
    <div class="meta">${label(main)}${byline(main)}${bookmark(main)}</div>
    ${headline(main,'h1')}${excerpt(main)}${coverage(s)}</div></article>`;
}
function stream(groups){
  return groups.map(([h])=>`<a class="tick" href="${articleURL(h)}"><time>${stamp(h.datum)}</time><span>${esc(h.cim)}<small>${esc(h.forras)}</small></span></a>`).join('');
}
const more=(key,text)=>`<a class="more" href="#${key}">${text} ${icon('next')}</a>`;
const sectionHead=key=>`<div class="sectionHead"><h2>${labels[key]}</h2>${more(key,'Összes hír')}</div>`;
function trending(){
  const multi=ranked.filter(s=>sourceNames(s).length>1&&age(s[0])<24);
  return multi.length>=5?multi:[...multi,...ranked.filter(s=>!multi.includes(s)&&age(s[0])<8)].slice(0,12);
}
function home(){
  const taken=new Set();
  function take(list,n){
    const chosen=list.filter(s=>!taken.has(s)).slice(0,n);
    chosen.forEach(s=>taken.add(s));
    return chosen;
  }
  taken.add(front);
  const pics=ranked.filter(s=>best(s).kep);
  const sides=take(pics.filter(s=>matchesTopic(s,'erdely')),1);
  sides.push(...take(pics.filter(s=>!matchesTopic(s,'erdely')),2-sides.length));
  sides.push(...take(ranked,2-sides.length));
  const now=take(latest,5);
  mirrorPool=take(mirrors(),3);
  mirrorIndex=0;
  newsFilter='all';
  const trends=take(trending(),4);
  const section=(key,count)=>{
    const pool=ranked.filter(s=>matchesTopic(s,key));
    const rows=take(pool.filter(s=>s.some(a=>a.topic===key&&a.kep)),1);
    rows.push(...take(pool,count-rows.length));
    if(!rows.length)return '';
    return `<section class="block ${key}">${sectionHead(key)}<div class="spread">${rows.map((s,i)=>tile(s,i?'row':'feature',false,key)).join('')}</div></section>`;
  };
  const top=`<div class="opening">${hero(front)}
    ${sides.length?`<div class="secondary">${sides.map(s=>tile(s,'side',true)).join('')}</div>`:''}
    ${now.length?`<aside class="rail"></aside>`:''}</div>`;
  const trend=trends.length?`<section class="block trend">${sectionHead('trend')}<div>${trends.map((s,i)=>`<article><b>0${i+1}</b><div>${headline(s[0])}${coverage(s)}</div></article>`).join('')}</div></section>`:'';
  const layout=top+mirrorStrip(mirrorPool)+section('erdely',5)+`<div id="pressSlot">${pressView()}</div>`+trend+`<div class="pair">${section('magyar',4)}${section('vilag',4)}</div>`+section('gazdasag',4)+section('sport',4)+section('kultura',4)+section('tech',4);
  newsPool=latest.filter(s=>now.includes(s)||!taken.has(s));
  return layout.replace('<aside class="rail"></aside>','<aside class="rail">'+newsRail()+'</aside>');
}
function brief(){
  const pool=[...new Set([front,...ranked])];
  const topics=new Set(), chosen=[];
  for(const s of pool){
    const key=s[0].topic;
    if(!topics.has(key)&&chosen.length<5){chosen.push(s);topics.add(key)}
  }
  return [...new Set([...chosen,...pool])].slice(0,5);
}
const empty=text=>`<div class="empty"><p>${text}</p>${more('cimlap','Vissza a címlapra')}</div>`;
const original=h=>`<a class="out" href="${esc(canonicalLink(h.link))}" target="_blank" rel="noopener noreferrer">${h.originalTitle?'Eredeti román cikk':'Eredeti cikk'} ↗</a>`;
// Local reading history. Match by article identity first, never by publisher alone.
let historyRows=read('readStories',[]);
let huGroups=[], pressEdition=read('press',null), pressGroups=[], pressBusy=false, pressFailed=false;
let changeList=[], currentDelta=null;
const dayMs=86400000;
const reportState=h=>({
  id:h.id,forras:h.forras,datum:h.datum,link:h.link,
  cim:cleanExcerpt(h.originalTitle||h.cim),lead:cleanExcerpt(h.originalLead||h.lead),
  displayTitle:h.cim,displayLead:h.lead
});
function previousRead(group,history=historyRows){
  const valid=history.filter(r=>Date.now()-r.at<7*dayMs);
  const direct=valid.find(r=>group.some(h=>r.articles.some(a=>a.id===h.id)));
  if(direct)return direct;
  // Only link a vanished feed item when several distinctive words still agree.
  return valid.find(r=>group.every(h=>r.articles.some(a=>
    h.id.startsWith('ro-')===a.id.startsWith('ro-')&&
    Math.abs(Date.parse(h.datum)-Date.parse(a.datum))<=dayMs&&match(reportState(h),a))));
}
function diffStory(group,prior){
  if(!prior)return null;
  const items=[];
  for(const h of group){
    const was=prior.articles.find(a=>a.id===h.id);
    if(!was){
      const other=!prior.articles.some(a=>a.forras===h.forras);
      items.push({h,kind:other?'Új forrás':'Új beszámoló'});
      continue;
    }
    const now=reportState(h);
    const title=was.cim!==now.cim,lead=was.lead!==now.lead;
    if(title||lead)items.push({h,was,title,lead,kind:title&&lead?'Cím és bevezető módosult':title?'A cím módosult':'A bevezető módosult'});
  }
  return items.length?{prior,items}:null;
}
function countChanges(){
  changeList=stories.map(s=>diffStory(s,previousRead(s))).filter(Boolean);
  $('#changeCount').textContent=changeList.length||'';
}
function recordRead(group){
  const prior=previousRead(group);
  const delta=diffStory(group,prior);
  // Retain unavailable reports so a temporary outage is not treated as a new source.
  const articles=[...group.map(reportState),...(prior?.articles||[]).filter(a=>!group.some(h=>h.id===a.id))].slice(0,20);
  historyRows=[{at:Date.now(),articles},...historyRows.filter(r=>r!==prior&&
    Date.now()-r.at<7*dayMs&&!r.articles.some(a=>group.some(h=>h.id===a.id)))].slice(0,60);
  write('readStories',historyRows);
  countChanges();
  if(delta||currentDelta?.route!==route())currentDelta={route:route(),delta};
  return currentDelta.delta;
}
function changeBlock(delta,inReader=false){
  const {prior,items}=delta;
  return `<section class="delta">
    <div class="deltaHead">${icon('history')}<strong>${inReader?'Mi változott azóta?':'Legutóbb olvastad'}</strong> <time>${stamp(prior.at)}</time></div>
    ${!inReader?`<h2>${esc(prior.articles[0].displayTitle)}</h2>`:''}
    ${items.map(({h,kind,was,title,lead})=>`<div class="change">
      <div class="meta"><span class="flag">${kind}</span>${byline(h)}</div>
      ${was?`<div class="before"><b>Korábban</b> ${esc([title&&was.displayTitle,lead&&was.displayLead].filter(Boolean).join(' · ')||'Nem volt bevezető.')}</div>`:''}
      ${headline(h)}${lead&&!h.lead?'<p>A bevezető már nem szerepel a hírfolyamban.</p>':excerpt(h)}
      ${inReader?original(h):`<a class="more" href="${articleURL(h)}">Megnézem a történetet ${icon('next')}</a>`}
    </div>`).join('')}</section>`;
}
function changesPage(){
  const recent=historyRows.filter(r=>Date.now()-r.at<7*dayMs);
  const unchanged=recent.filter(r=>!changeList.some(c=>c.prior===r)).map(r=>[r,r.articles.find(h=>byId.has(h.id))]).filter(([,h])=>h);
  return `<section class="list changes"><h1>Mi változott azóta?</h1>
    <p>Az elmúlt hét napban itt megnyitott történeteket vetjük össze az elérhető hírekkel. Az új forrásokat és a címek vagy bevezetők módosítását jelezzük. A teljes cikk szövegét nem követjük.</p>
    ${changeList.length?changeList.map(c=>changeBlock(c)).join(''):`<div class="quiet"><h2>${recent.length?'Nincs új változás a friss válogatásban.':'Melyik ügy érdekel?'}</h2>
      <p>${recent.length?'A már nem elérhető híreket nem tudjuk összehasonlítani.':'Nyiss meg egy történetet. Ha később új beszámoló érkezik vagy változik a szöveg, itt látod majd a különbséget.'}</p>
      ${more('cimlap','Tovább a hírekhez')}</div>`}
    ${unchanged.length?`<h2>Korábban megnyitott történetek</h2>${unchanged.map(([r,h])=>`<a class="tick" href="${articleURL(h)}"><time>${stamp(r.at)}</time><span>${esc(h.displayTitle)}<small>${esc(h.forras)}</small></span></a>`).join('')}`:''}
    <div class="historyNote"><small>Legfeljebb 60 történet, csak ebben a böngészőben.</small>${recent.length?'<button data-action="forget">Olvasási előzmények törlése</button>':''}</div>
    </section>`;
}
function indexStories(){
  const disabled=new Set(settings.forrasokKi||[]);
  const rows=(pressEdition?.items||[]).filter(h=>!disabled.has(h.forras)&&age(h)<48&&age(h)>-.1);
  pressGroups=groupReports(rows.map(h=>({...h,cim:h.originalTitle,lead:h.originalLead})))
    .map(g=>g.map(a=>rows.find(h=>a.id===h.id)));
  stories=[...huGroups,...pressGroups];
  byId=new Map(stories.flatMap(g=>g.map(h=>[h.id,g])));
  countChanges();
  signalCount();
}
function pressSource(h){
  return `<div class="roSource"><strong>${esc(h.forras)}</strong><time>${stamp(h.datum)}</time></div>`;
}
function roOriginal(h){
  return `<div class="roOriginal"><small>Eredeti román cím · ${esc(h.forras)}</small>
    <a lang="ro" href="${esc(canonicalLink(h.link))}" target="_blank" rel="noopener noreferrer">${esc(h.originalTitle)} ↗</a></div>`;
}
function pressView(full=false){
  const head=full?'<h1>Román sajtó magyarul</h1>':sectionHead('roman');
  const explanation='<p class="pressNote">Gépi fordítás a román lapok címeiből és rövid bevezetőiből. A fordítás pontatlan lehet.</p>';
  const items=full?pressGroups:pressGroups.slice(0,3);
  const status=pressFailed||Date.now()-pressEdition?.at>1800000?'<p class="pressNote">Korábbi válogatás · '+(pressEdition?.at?stamp(pressEdition.at):'')+'</p>':'';
  return `<section class="press ${full?'pressFull':'block roman'}">${head}
    ${items.length?explanation+status+`<div class="pressGrid">${items.map(group=>{
      const h=group[0];
      return `<article>${pressSource(h)}${headline(h,full?'h2':'h3')}${excerpt(h)}
        ${full?group.map(roOriginal).join(''):''}
        <div class="pressActions">${group.length>1?coverage(group):`<a class="more" href="${articleURL(h)}">Magyarul és románul ${icon('next')}</a>`}${bookmark(h)}</div></article>`;
    }).join('')}</div>`:`<div class="pressNote" role="status">${pressBusy?'A magyar lapszemle betöltése…':'A magyar fordítás most nem érhető el. <button data-action="retryPress">Újrapróbálom ↻</button>'}</div>`}
    </section>`;
}
function updatePress(){
  indexStories();
  const key=route().split('/')[0];
  if(key==='cimlap'&&front){
    const slot=document.querySelector('#pressSlot');
    if(slot)slot.innerHTML=pressView();
  }else if(['roman','valtozasok','figyelo'].includes(key)||route().startsWith('cikk/ro-'))render();
}
async function loadPress(){
  if(pressBusy)return;
  pressBusy=true;
  try{
    const result=await json('/api/roman-sajto',11500);
    if(!result.items?.length)throw Error('Üres lapszemle');
    pressEdition=result;
    write('press',result);
    pressFailed=false;
  }catch{pressFailed=true}
  finally{pressBusy=false;updatePress()}
}
function reader(id){
  const live=byId.get(id);
  const s=live||saved[id];
  const h=Array.isArray(s)&&s.find(a=>a.id===id);
  if(!h&&id?.startsWith('ro-')&&pressBusy)return '<div class="loading">A magyar lapszemle betöltése…</div>';
  if(!h)return empty('A cikk már nincs a friss válogatásban.');
  const delta=live?recordRead(s):null;
  document.title=h.cim+' – NapHíre';
  const multi=sourceNames(s).length>1;
  const rest=s.filter(a=>a!==h&&(!multi||s.find(x=>x.forras===a.forras)!==a)), summary=summaryFor(s,settings,h.link);
  if(freshWatch(h))setWatches(watches.map(w=>matchesWatch(h,w.term)?{...w,seen:[...new Set([...w.seen,id])].slice(-1500)}:w));
  const moreNews=(h.originalTitle?pressGroups:latest).filter(g=>g!==s&&matchesTopic(g,h.topic)).slice(0,4);
  return `<div class="reader">
    <article><a class="more" href="#cimlap">${icon('back')} Címlap</a>
    <div class="meta">${label(h)}${byline(h)}${bookmark(h)}<button data-action="share" aria-label="Megosztás" title="Eredeti hivatkozás másolása">${icon('share')}</button></div>
    <h1>${esc(h.cim)}</h1>${delta?changeBlock(delta,true):''}
    ${h.originalTitle?'<p class="pressNote">Gépi fordítás · Az eredeti román szöveg az irányadó.</p>':''}
    ${excerpt(h)}${h.originalTitle?roOriginal(h):''}${photo(h,true)}
    ${summary?`<h2>Szerkesztői összefoglaló</h2><p>${esc(summary)}</p>`:''}
    ${original(h)}
    ${sourceNames(s).length>1?`<section class="mirror"><div class="mirrorHead"><h2>${icon('compare')}Sajtótükör</h2></div>${compare(s)}</section>`:''}
    ${rest.length?`<h2>Korábbi beszámolók</h2>${rest.map(a=>`<section>${byline(a)}${headline(a)}${excerpt(a)}${original(a)}</section>`).join('')}`:''}</article>
    ${moreNews.length?`<aside><h2>Még a rovatból</h2>${stream(moreNews)}${more(h.topic,'A rovat hírei')}</aside>`:''}</div>`;
}
function listing(key){
  const groups=key==='friss'?latest:key==='otperc'?brief():key==='trend'?trending():
    key==='mentett'?Object.entries(saved).reverse().map(([id,s])=>[s.find(a=>a.id===id),...s.filter(a=>a.id!==id)]):
    latest.filter(s=>matchesTopic(s,key)).map(s=>[...s].sort((a,b)=>Number(b.topic===key)-Number(a.topic===key)));
  return `<section class="list ${key}"><h1>${labels[key]}</h1>
   ${key==='trend'?'<p>Több lapban is megjelent ügyek és friss kiemelések.</p>':''}
   ${groups.length?groups.map((s,i)=>{
     const h=s[0];
     return `<article class="entry">${key==='otperc'?`<b>0${i+1}</b>`:picture(h)}
       <div><div class="meta">${label(h)}${byline(h)}${bookmark(h)}</div>
       ${headline(h,'h2')}${excerpt(h)}${coverage(s)}</div></article>`;
   }).join(''):empty(key==='mentett'?'A könyvjelzővel ide mentheted a cikkeket ezen az eszközön.':'Ebben a rovatban még nincs friss hír.')}</section>`;
}
function render(){
  const [key,id]=route().split('/');
  signalCount();
  document.title=(Object.hasOwn(labels,key)?labels[key]+' – ':'')+'NapHíre · Iránytű';
  $('#count').textContent=Object.keys(saved).length||'';
  react('nav a,.editions a',a=>{
    if(a.hash==='#'+key)a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if(key==='roman'){page.innerHTML=pressView(true);return}
  if(key==='valtozasok'){page.innerHTML=changesPage();return}
  if(!front&&key!=='mentett'&&!(key==='cikk'&&(saved[id]||id?.startsWith('ro-')))){
    page.innerHTML=busy?'<div class="loading">Friss hírek betöltése…</div>':'<button class="out" data-action="refresh">Hírek betöltése</button>';
    return;
  }
  page.innerHTML=key==='figyelo'?watchPage():key==='tukor'?mirrorPage():key==='cikk'?reader(id):key!=='cimlap'&&Object.hasOwn(labels,key)?listing(key):home();
}
function notify(text){
  clearTimeout(timer);
  $('#notice').textContent=text;
  timer=setTimeout(()=>$('#notice').textContent='',2900);
}
function panel(search){
  const sources=[...new Set(stories.flat().map(h=>h.forras))].sort();
  dialog.innerHTML=`<div class="panelHead"><h2 id="panelTitle">${search?'Keresés':'Rovatok'}</h2>
   <button data-action="close" aria-label="Bezárás">${icon('close')}</button></div>
   ${search?`<form><input type="search" aria-label="Keresőkifejezés" autofocus placeholder="Cím, téma, kulcsszó…"><select aria-label="Forrás"><option value="">Minden forrás</option>${sources.map(n=>`<option>${esc(n)}</option>`).join('')}</select></form><button id="followSearch" hidden></button><div id="results"></div>`:
   `<div class="links">${Object.keys(labels).map(navLink).join('')}<a href="/klasszikus">Klasszikus ↗</a><a href="/korkep">Körkép ↗</a></div>`}`;
  dialog.showModal();
  if(!search)return;
  const form=$('#panel form');
  function results(){
    const words=fold(form.elements[0].value.trim()).split(/\s+/);
    const source=form.elements[1].value;
    const term=form.elements[0].value.trim();
    const follow=$('#followSearch');
    follow.hidden=term.length<3||term.length>60;
    follow.dataset.follow=term;
    follow.textContent='+ „'+term+'” követése minden lapban';
    const matches=stories.flat().filter(h=>(!source||h.forras===source)&&words.every(w=>fold(h.cim+' '+h.lead+' '+h.forras).includes(w)));
    $('#results').innerHTML=matches.length?matches.map(h=>`<a href="${articleURL(h)}">${byline(h)}<strong>${esc(h.cim)}</strong></a>`).join(''):'<p>Nincs találat. Próbálj rövidebb kifejezést.</p>';
  }
  form.oninput=results;
  form.onsubmit=e=>{e.preventDefault();$('#results a')?.click()};
  results();
}
function save(id){
  const next={...saved};
  if(next[id])delete next[id];else next[id]=byId.get(id)||Object.values(saved).find(s=>s.some(h=>h.id===id));
  if(!write('saved',next))return notify('A böngésző nem tudta menteni a változást.');
  saved=next;
  $('#count').textContent=Object.keys(saved).length||'';
  if(route()==='mentett')render();
  else react('[data-save]',n=>{if(n.dataset.save===id)n.outerHTML=bookmark({id})});
  notify(next[id]?'Cikk elmentve':'Eltávolítva a mentett hírekből');
}
document.addEventListener('submit',e=>{
  if(e.target.id!=='follow')return;
  e.preventDefault();
  addWatch(e.target.elements.term.value);
});
document.addEventListener('click',async e=>{
  const a=e.target.closest('a'),btn=e.target.closest('button');
  if(a){
    dialog.close();
    if(a.getAttribute('href')==='#'+route()){e.preventDefault();scrollTo(0,0)}
  }
  if(e.target===dialog)dialog.close();
  if(!btn)return;
  if(btn.dataset.save)return save(btn.dataset.save);
  if('step' in btn.dataset){
    mirrorIndex=(mirrorIndex+Number(btn.dataset.step)+mirrorPool.length)%mirrorPool.length;
    $('.mirror').outerHTML=mirrorStrip(mirrorPool);
    document.querySelector('[data-step="'+btn.dataset.step+'"]')?.focus({preventScroll:true});
    return;
  }
  if(btn.dataset.news){
    newsFilter=btn.dataset.news;
    $('.rail').innerHTML=newsRail();
    document.querySelector('[data-news="'+newsFilter+'"]')?.focus({preventScroll:true});
    return;
  }
  if('filter' in btn.dataset||'remove' in btn.dataset||'follow' in btn.dataset||btn.dataset.action==='read')return updateWatch(btn);
  switch(btn.dataset.action){
    case 'search':return panel(true);
    case 'menu':return panel(false);
    case 'close':return dialog.close();
    case 'refresh':loadPress();return refresh(true);
    case 'retryPress':loadPress();updatePress();return;
    case 'forget':
      historyRows=[];currentDelta=null;write('readStories',[]);countChanges();render();return;
    case 'share':{
      const url=$('.reader>article>.out').href;
      try{await navigator.clipboard.writeText(url);notify('Az eredeti cikk linkje a vágólapon van.')}
      catch{window.prompt('Az eredeti cikk linkje',url)}
    }
  }
});
window.addEventListener('hashchange',()=>{dialog.close();currentDelta=null;render();scrollTo(0,0)});
window.addEventListener('keydown',e=>{
  if(e.key==='/'&&!dialog.open&&!e.ctrlKey&&!e.metaKey){e.preventDefault();panel(true)}
});
async function json(url,ms){
  const response=await fetch(url,{signal:AbortSignal.timeout(ms)});
  if(!response.ok)throw Error('Hálózati hiba');
  return response.json();
}
function apply(data){
  settings=data.settings;
  build(data);
  $('#incoming').hidden=true;
  render();
  pending=data;
}
let busy=false;
async function refresh(force=false){
  if(busy)return;
  busy=true;
  if(force)$('#status').textContent='Frissítés…';
  try{
    const [data,config]=await Promise.all([json('/api/iranytu',8000),json('/settings.json',2500).catch(()=>settings)]);
    data.settings=config||{};
    const changed=pending&&(JSON.stringify(pending.items)!==JSON.stringify(data.items)||JSON.stringify(pending.settings)!==JSON.stringify(data.settings));
    if(!front||force||route()==='valtozasok')apply(data);
    else if(changed){
      $('#incoming').hidden=false;
      const n=data.items.filter(h=>!byId.has(h.id)&&watched(h)&&!config?.forrasokKi?.includes(h.forras)).length;
      $('#incoming').textContent=n?'Figyelő · '+n+' új találat – Frissítés ↻':'Új hírek betöltése ↻';
    }else $('#incoming').hidden=true;
    if(data.items.length)write('last',data);
    if(force)notify('A hírek frissültek.');
  }catch(error){
    console.warn(error);
    if(!front&&!['mentett','roman','valtozasok'].includes(route())&&!route().startsWith('cikk/ro-')&&!saved[route().split('/')[1]])page.innerHTML='<div class="empty"><p>Most nem érkeztek meg a hírek.</p><button class="out" data-action="refresh">Újrapróbálom</button></div>';
    $('#status').textContent=front?'Korábbi kiadás · '+stamp(pending.at):'Nincs kapcsolat';
  }finally{busy=false}
}
loadPress();
indexStories();
const cache=read('last',null);
if(cache&&Date.now()-cache.at<3600000){try{apply(cache)}catch{pending=null}}
refresh();
if(!front&&(route()==='roman'||route()==='mentett'||route().startsWith('cikk/')))render();
setInterval(()=>{if(!document.hidden)loadPress()},900000);
setInterval(()=>{if(!document.hidden)refresh()},300000);
