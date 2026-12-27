'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {canonicalLink,cleanExcerpt,match}=NHStories;
const labels={erdely:'Erdély',magyar:'Magyarország',vilag:'Világ',gazdasag:'Gazdaság',sport:'Sport',kultura:'Kultúra',tech:'Tech'};
let groups=[],articles=[],saved=JSON.parse(localStorage.getItem('napmap-saved')||'{}');
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const age=h=>(Date.now()-Date.parse(h.datum))/3600000;
const time=d=>new Date(d).toLocaleTimeString('hu-HU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Bucharest'});
const source=s=>[...new Set(s.map(h=>h.forras))];
const sourceHosts={'Maszol':'maszol.ro','Krónika':'kronika.ro','Székelyhon':'szekelyhon.ro','Transtelex':'transtelex.ro','HVG':'hvg.hu','24.hu':'24.hu','Index':'index.hu','444':'444.hu','Telex':'telex.hu','ATV':'atv.hu','Origo':'origo.hu','News.ro':'news.ro','Digi24':'digi24.ro','HotNews':'hotnews.ro','Agerpres':'agerpres.ro'};
const sourceIcon=name=>{const host=sourceHosts[name]||name.toLowerCase().replace(/\s+/g,'')+'.ro';return '<span class="sourceIcon" title="'+esc(name)+'"><img loading="lazy" src="https://www.google.com/s2/favicons?domain='+encodeURIComponent(host)+'&sz=64" alt="" onerror="this.remove()"><b>'+esc(name.slice(0,1))+'</b></span>'};
const artImage=(h,kind='')=>h?.kep?'<span class="artImage '+kind+'"><img loading="lazy" src="'+esc(h.kep)+'" alt="" onerror="this.parentNode.classList.add(\'artMissing\');this.remove()"><span class="artFallback"><b>'+esc(labels[h.topic]||h.forras||'NapHíre')+'</b><i>'+esc(h.cim)+'</i></span></span>':'<span class="artImage artMissing '+kind+'"><span class="artFallback"><b>'+esc(labels[h?.topic]||h?.forras||'NapHíre')+'</b><i>'+esc(h?.cim||'Mai történet')+'</i></span></span>';
const photo=h=>h?.kep?'<div class="image"><span class="imageFallback"><small>'+esc(labels[h.topic]||h.forras)+'</small><b>'+esc(h.cim)+'</b></span><img loading="lazy" src="'+esc(h.kep)+'" alt="" onerror="this.parentNode.classList.add(\'imageFailed\');this.remove()"></div>':'';
const meta=h=>'<div class="by">'+sourceIcon(h.forras)+esc(h.forras)+' · '+time(h.datum)+pin(h)+'</div>';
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
 return groups.filter(g=>usable(g)&&g.some(h=>h.topic===key)).slice(0,n).map(g=>g.find(h=>h.topic===key)||g[0]);
}
function sectionTitle(title,tail='A szerkesztőség válogatása'){return '<div class="sectionHead"><h2>'+title+'</h2><span>'+tail+'</span></div>'}
function mini(h){return '<article class="mini">'+(h.kep?'<a href="'+link(h)+'">'+photo(h)+'</a>':'')+meta(h)+headline(h)+deck(h)+coverage(groups.find(g=>g.includes(h))||[h])+'</article>'}
const noise=/\bkvíz\b|szinkronját|karácsonyi filmje|névnapi kívánságok|boldog születésnapot|horoszkóp|a nap legfontosabb hírei|top hírek|napi összefoglaló/i;
const usable=g=>g?.[0]?.cim&&!noise.test(g[0].cim);
const importance=g=>g.length*2+Math.max(0,12-age(g[0]));
const rankedShared=()=>groups.filter(g=>usable(g)&&g.length>1).sort((a,b)=>b.length-a.length||age(a[0])-age(b[0])||Date.parse(b[0].datum)-Date.parse(a[0].datum));
const leadGroup=()=>{
 const shared=rankedShared(),threePlus=shared.filter(g=>g.length>=3),pool=threePlus.length?threePlus:shared;
 const territory=g=>g.some(h=>h.topic==='erdely')?1:0;
 return pool.sort((a,b)=>b.length-a.length||territory(b)-territory(a)||age(a[0])-age(b[0]))[0]||groups.find(g=>usable(g)&&g[0].kep)||groups.find(usable)||groups[0];
};
function digestGroups(){
 const pool=groups.filter(usable).slice(0,100),chosen=[],used=new Set(),order=['erdely','magyar','vilag','gazdasag','sport','kultura','tech'];
 for(const topic of order){const g=pool.find(x=>x[0].topic===topic&&!used.has(topic));if(g){used.add(topic);chosen.push(g)}if(chosen.length===5)break}
 for(const g of pool)if(chosen.length<5&&!chosen.includes(g))chosen.push(g);
 return chosen.slice(0,5);
}
function renderHero(){
 const editorial=groups.filter(usable),lead=leadGroup(),h=lead[0],others=editorial.filter(g=>g!==lead).slice(0,4);
 const sourceRows=lead.map(x=>'<a class="sourceLine" href="'+link(x)+'"><span class="sourceMark">'+esc(x.forras.slice(0,1))+'</span><span><b>'+esc(x.forras)+'</b><small>'+esc(x.cim)+'</small></span><time>'+time(x.datum)+'</time></a>').join('');
 return '<section class="front" id="naptemaja"><div class="heroTop"><span>NAP TÉMÁJA</span><span>'+source(lead).length+' szerkesztőség · egy történet</span></div><div class="heroMain"><a class="heroVisual" href="'+link(h)+'">'+(h.kep?photo(h):'<span class="heroPattern"><small>'+esc(labels[h.topic]||'A nap híre')+'</small><b>'+esc(h.cim)+'</b></span>')+'<span class="heroCategory">'+esc(labels[h.topic]||'A nap híre')+'</span></a><div class="heroStory">'+meta(h)+'<div class="kicker">A nap fő története · '+esc(labels[h.topic]||'Hírek')+'</div>'+headline(h,'h1')+deck(h)+'<a class="storyOpen" href="'+link(h)+'">A történet és a teljes háttér ↗</a></div><aside class="heroSources"><h2>Hol jelent meg?</h2><p>Ugyanaz az ügy, különböző szerkesztőségi nézőpontok.</p>'+sourceRows+'</aside></div><div class="latest" id="friss"><b class="latestLabel">Közben történt</b>'+others.map(g=>'<article><time>'+time(g[0].datum)+'</time>'+headline(g[0])+'</article>').join('')+'</div></section>';
}
function local(){
 const a=cards('erdely',5).filter(h=>usable(groups.find(g=>g.includes(h))||[h]));return a.length?'<section class="section local" id="erdely">'+sectionTitle('Erdély','Közeli ügyek, nagy összefüggések')+'<div class="localGrid"><article class="localFeature">'+(a[0].kep?'<a href="'+link(a[0])+'">'+photo(a[0])+'</a>':'')+meta(a[0])+headline(a[0])+deck(a[0])+coverage(groups.find(g=>g.includes(a[0]))||[a[0]])+'</article><div class="localList">'+a.slice(1).map(h=>'<article class="'+(h.kep?'hasImage':'noImage')+'">'+(h.kep?'<a href="'+link(h)+'">'+photo(h)+'</a>':'')+'<div>'+meta(h)+headline(h)+coverage(groups.find(g=>g.includes(h))||[h])+'</div></article>').join('')+'</div></div></section>':'';
}
function digest(){
 const chosen=digestGroups();
 return '<section class="section digest" id="otperc">'+sectionTitle('A nap öt percben','5 ügy · több nézőpont')+'<div class="digestGrid">'+chosen.slice(0,5).map((g,i)=>'<article><b>0'+(i+1)+'</b>'+meta(g[0])+headline(g[0])+coverage(g)+'</article>').join('')+'</div></section>';
}
function changed(){
 const alreadyShown=new Set([leadGroup(),...digestGroups()]),shared=rankedShared().filter(g=>!alreadyShown.has(g)).slice(0,3);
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
function storyLink(h){return '<a href="'+link(h)+'">'+esc(h.cim)+'</a>'}
function sourceList(g){return '<div class="sourceList">'+g.map(h=>'<a class="sourceItem" href="'+link(h)+'"><span class="sourceInitial">'+esc(h.forras.slice(0,1))+'</span><span><b>'+esc(h.forras)+'</b><small>'+esc(h.cim)+'</small></span><time>'+time(h.datum)+'</time></a>').join('')+'</div>'}
function frontMatter(){
 const editorial=groups.filter(usable),lead=leadGroup()||editorial[0],h=lead?.[0];
 if(!h)return '<section class="noNews"><p>Most nem érkezett friss hír.</p><button onclick="location.reload()">Újratöltés</button></section>';
 const next=editorial.filter(g=>g!==lead).slice(0,4);
 return '<section class="frontMatter" id="naptemaja"><div class="editionLine"><span>MA A SAJTÓBAN</span><strong>'+source(lead).length+' forrás · egy történet</strong></div><div class="frontSpread"><a class="frontImage" href="'+link(h)+'">'+(h.kep?photo(h):'<span class="noPhoto"><i>'+esc(labels[h.topic]||'A nap híre')+'</i><b>'+esc(h.cim)+'</b></span>')+'<span class="imageCaption">A nap fő története · '+esc(labels[h.topic]||'Hírek')+'</span></a><div class="frontCopy"><div class="by"><span class="dot"></span>'+esc(h.forras)+' · '+time(h.datum)+pin(h)+'</div><div class="kicker">A nap témája</div><h1>'+storyLink(h)+'</h1>'+deck(h)+'<a class="readStory" href="'+link(h)+'">A történet és a teljes háttér <b>↗</b></a></div></div><div class="sourceSpread"><div><b>Hol jelent meg?</b><p>Ugyanaz az ügy, különböző szerkesztőségi nézőpontok.</p></div>'+sourceList(lead)+'</div><div class="nowStrip"><b>Most a címlapon</b>'+next.map(g=>'<a href="'+link(g[0])+'"><time>'+time(g[0].datum)+'</time>'+esc(g[0].cim)+'</a>').join('')+'</div></section>';
}
function fiveMinute(){
 const picked=digestGroups();if(!picked.length)return '';
 return '<section class="fiveMinute" id="otperc"><header><span>RÖVIDEN, AMI SZÁMÍT</span><h2>Ma 5 percben</h2><p>Öt történet, a megjelölt szerkesztőségek címeivel.</p></header><ol>'+picked.map((g,i)=>'<li><b class="ordinal">0'+(i+1)+'</b><div><div class="by"><span class="dot"></span>'+esc(g[0].forras)+' · '+time(g[0].datum)+'</div><h3>'+storyLink(g[0])+'</h3>'+coverage(g)+'</div></li>').join('')+'</ol></section>';
}
function regionDesk(key,feature=false){
 const a=cards(key,5);if(!a.length)return '';
 const [lead,...rest]=a;
 return '<section class="regionDesk '+(feature?'regionFeature':'')+'" id="'+key+'"><header><span>'+esc(key==='erdely'?'A KÖZELI TÉRSÉG':key==='magyar'?'BUDAPEST ÉS VIDÉK':'A NAGYVILÁG')+'</span><h2>'+labels[key]+'</h2></header><article class="regionLead">'+(lead.kep?'<a class="regionPhoto" href="'+link(lead)+'">'+photo(lead)+'</a>':'')+'<div>'+meta(lead)+headline(lead,'h3')+deck(lead)+coverage(groups.find(g=>g.includes(lead))||[lead])+'</div></article><div class="regionLines">'+rest.map(h=>'<article><time>'+time(h.datum)+'</time><div>'+meta(h)+headline(h)+coverage(groups.find(g=>g.includes(h))||[h])+'</div></article>').join('')+'</div></section>';
}
function sourceDesk(){
 const picks=rankedShared().filter(g=>g!==leadGroup()).slice(0,4);if(!picks.length)return '';
 return '<section class="sourceDesk" id="ugyanerrol"><header><span>FORRÁSKÖZI TÖRTÉNETEK</span><h2>Ugyanarról írnak</h2><p>A közös ügyek és az eltérő címek egy helyen.</p></header><div class="sourceStories">'+picks.map((g,i)=>'<article class="sourceStory '+(i===0?'sourceStoryLead':'')+'">'+(g[0].kep?'<a class="storyPhoto" href="'+link(g[0])+'">'+photo(g[0])+'</a>':'')+'<b class="sourceCount">'+source(g).length+' FORRÁS</b>'+headline(g[0],'h3')+sourceList(g)+'<a class="readStory" href="'+link(g[0])+'">Teljes történet ↗</a></article>').join('')+'</div></section>';
}
function beat(key,title,eyebrow){
 const a=cards(key,4);if(!a.length)return '';
 return '<section class="beat '+key+'" id="'+key+'"><header><span>'+eyebrow+'</span><h2>'+title+'</h2></header><div class="beatLead">'+(a[0].kep?'<a href="'+link(a[0])+'">'+photo(a[0])+'</a>':'')+'<div>'+meta(a[0])+headline(a[0])+deck(a[0])+'</div></div><ul>'+a.slice(1).map(h=>'<li>'+meta(h)+headline(h)+coverage(groups.find(g=>g.includes(h))||[h])+'</li>').join('')+'</ul></section>';
}
function storyImage(h,cls=''){
 const image=h?.kep?'<img loading="lazy" src="'+esc(h.kep)+'" alt="" onerror="this.remove()">':'';
 return '<span class="storyImage '+cls+'">'+image+'</span>';
}
function featureStory(h,cls=''){
 if(!h)return '';
 const g=groups.find(x=>x.includes(h))||[h];
 return '<article class="featureStory '+cls+'"><a class="featurePhoto" href="'+link(h)+'" aria-label="'+esc(h.cim)+'">'+storyImage(h)+'</a><div class="featureText"><div class="by"><span class="dot"></span>'+esc(h.forras)+' · '+time(h.datum)+pin(h)+'</div><span class="topicMark">'+esc(labels[h.topic]||'Hír')+'</span>'+headline(h,'h2')+deck(h)+coverage(g)+'</div></article>';
}
function listStory(h){
 const g=groups.find(x=>x.includes(h))||[h];
 return '<article class="listStory"><div class="by"><span class="dot"></span>'+esc(h.forras)+' · '+time(h.datum)+'</div>'+headline(h,'h3')+coverage(g)+'</article>';
}
function leadFeature(){
 const g=leadGroup(),h=g?.[0];if(!h)return '<div class="empty">A friss hírek betöltése…</div>';
 const topic=labels[h.topic]||'A nap híre';
 return '<section class="leadFeature" id="naptemaja"><div class="leadEyebrow"><span>A NAP TÉMÁJA</span><b>'+esc(topic)+'</b></div><div class="leadComposition"><a class="leadImage" href="'+link(h)+'" aria-label="'+esc(h.cim)+'">'+(h.kep?storyImage(h):'<span class="leadNoImage"><small>'+esc(topic)+'</small></span>')+'</a><article class="leadArticle"><div class="by"><span class="dot"></span>'+esc(h.forras)+' · '+time(h.datum)+pin(h)+'</div><span class="leadLabel">A nap közös története</span>'+headline(h,'h1')+deck(h)+'</article></div><div class="leadCoverage"><div class="coverageIntro"><b>'+source(g).length+' szerkesztőség ír róla</b><span>Ugyanaz az ügy, több nézőpontból.</span></div>'+g.map(x=>'<a href="'+link(x)+'"><strong>'+esc(x.forras)+'</strong><span>'+esc(x.cim)+'</span></a>').join('')+'</div></section>';
}
function currentStories(){
 const rows=groups.filter(usable).filter(g=>g!==leadGroup()).slice(0,4);
 return rows.length?'<section class="currentStories" id="friss"><header><span>MI TÖRTÉNIK MOST?</span><a href="#tukor">Ugyanerről több forrásban ↗</a></header><div>'+rows.map(g=>'<article><time>'+time(g[0].datum)+'</time>'+headline(g[0],'h3')+'<small>'+esc(g[0].forras)+'</small></article>').join('')+'</div></section>':'';
}
function trendingGroups(){return rankedShared().filter(g=>g!==leadGroup()&&g.length>=3).slice(0,3)}
function trendingNow(){
 const rows=trendingGroups();if(!rows.length)return '';
 const [lead,...rest]=rows;
 return '<section class="trendingNow" id="porog"><header><span>TÖBB SZERKESZTŐSÉG FIGYELI</span><h2>Mi pörög most?</h2><p>A közös témák egy helyen, a forráscímekkel együtt.</p></header><div class="trendingGrid"><article class="trendLead">'+featureStory(lead[0],'trendFeature')+'<div class="trendSources">'+source(lead).map(s=>'<span>'+esc(s)+'</span>').join('')+'</div></article><div class="trendSide">'+rest.map(g=>'<article>'+(g[0].kep?'<a class="trendPhoto" href="'+link(g[0])+'">'+storyImage(g[0])+'</a>':'')+'<div class="by"><span class="dot"></span>'+esc(g[0].forras)+' · '+time(g[0].datum)+'</div>'+headline(g[0],'h3')+'<a class="trendCount" href="'+link(g[0])+'">'+source(g).length+' szerkesztőség ír róla ↗</a></article>').join('')+'</div></div></section>';
}
function fiveMinute(){
 const picked=digestGroups();if(!picked.length)return '';
 const lead=picked[0],h=lead[0];
 return '<section class="fiveMinute" id="otperc"><header><span>GYORS ÁTTEKINTÉS</span><h2>Ma 5 percben</h2><p>Öt fontos ügy, képpel és a forrásokkal.</p></header><div class="briefStories"><article class="briefLead"><a class="briefPhoto" href="'+link(h)+'">'+(h.kep?storyImage(h):'<span class="briefNoImage"><small>'+esc(labels[h.topic]||'Mai történet')+'</small></span>')+'<span class="briefPhotoLabel">Kiemelt ügy</span></a><div class="briefLeadText"><div class="by"><span class="dot"></span>'+esc(h.forras)+' · '+time(h.datum)+'</div>'+headline(h,'h3')+coverage(lead)+'</div></article><div class="briefList">'+picked.slice(1).map(g=>'<article><div class="by"><span class="dot"></span>'+esc(g[0].forras)+' · '+time(g[0].datum)+'</div>'+headline(g[0],'h3')+coverage(g)+'</article>').join('')+'</div></div></section>';
}
function editorialChannel(key,title,mode){
 const rows=cards(key,5);if(!rows.length)return '';
 return '<section class="editorialChannel channel-'+mode+'" id="'+key+'"><header class="channelHeader"><span>'+esc(key==='erdely'?'A TÉRSÉG TÖRTÉNETEI':key==='magyar'?'MAGYARORSZÁG':key==='vilag'?'NEMZETKÖZI HÍREK':title.toUpperCase())+'</span><h2>'+esc(title)+'</h2><i></i><a href="#'+key+'">További hírek ↗</a></header><div class="channelBody">'+featureStory(rows[0],'channelLead')+'<div class="channelList">'+rows.slice(1).map(listStory).join('')+'</div></div></section>';
}
function commonCoverage(){
 const hot=trendingGroups(),rows=rankedShared().filter(g=>g!==leadGroup()&&!hot.includes(g)).slice(0,3);if(!rows.length)return '';
 return '<section class="commonCoverage" id="tukor"><header><span>EGY TÖRTÉNET · TÖBB SZERKESZTŐSÉG</span><h2>Ugyanarról írnak</h2></header><div>'+rows.map((g,i)=>'<article class="coverageStory cov-'+i+'">'+featureStory(g[0])+'<div class="coverageSources">'+g.map(h=>'<a href="'+link(h)+'"><b>'+esc(h.forras)+'</b><span>'+esc(h.cim)+'</span></a>').join('')+'</div></article>').join('')+'</div></section>';
}
function storyTile(h,cls='',showDeck=false){const g=groups.find(x=>x.includes(h))||[h];return '<article class="storyTile '+cls+'"><a class="tileVisual" href="'+link(h)+'">'+artImage(h)+'</a><div class="tileText">'+meta(h)+headline(h,'h3')+(showDeck?deck(h):'')+coverage(g)+'</div></article>'}
function sharedTile(g,cls=''){const h=g[0];return '<article class="sharedTile '+cls+'"><div class="sharedHead">'+source(g).map(sourceIcon).join('')+'<b>'+source(g).length+' forrás</b></div>'+headline(h,'h3')+'<div class="sharedSources">'+g.map(x=>'<a href="'+link(x)+'"><span>'+sourceIcon(x.forras)+'</span><b>'+esc(x.forras)+'</b><small>'+esc(x.cim)+'</small></a>').join('')+'</div></article>'}
function home(){
 const lead=leadGroup()||groups.find(usable)||[],h=lead[0],others=groups.filter(usable).filter(g=>g!==lead).slice(0,5),hot=trendingGroups().slice(0,3),digest=digestGroups(),shared=rankedShared().filter(g=>g!==lead&&!hot.includes(g)).slice(0,3);
 const channel=(key,title,style,n=4)=>{const a=cards(key,n);if(!a.length)return '';return '<section class="desk '+style+'" id="'+key+'"><header class="deskHeader"><span>'+esc(key==='erdely'?'A TÉRSÉG TÖRTÉNETEI':key==='magyar'?'BUDAPEST · VIDÉK · ORSZÁG':key==='vilag'?'NEMZETKÖZI HÍREK':title.toUpperCase())+'</span><h2>'+esc(title)+'</h2><a href="#'+key+'">A rovat hírei <b>↗</b></a></header><div class="deskGrid">'+a.map((x,i)=>storyTile(x,i===0?'deskLead':'',i===0)).join('')+'</div></section>'};
 const leadMarkup=h?'<section class="dailyLead" id="naptemaja"><div class="leadImageLink"><a href="'+link(h)+'">'+artImage(h,'heroArt')+'<span class="imageFlag">A NAP TÉMÁJA</span></a></div><div class="leadWords"><div class="editionTag"><span>KIEMELT TÖRTÉNET</span><b>'+esc(labels[h.topic]||'Hírek')+'</b></div><div class="by">'+sourceIcon(h.forras)+esc(h.forras)+' · '+time(h.datum)+pin(h)+'</div>'+headline(h,'h1')+deck(h)+'<a class="storyOpen" href="'+link(h)+'">A történet összes forrása <b>↗</b></a><div class="leadOutlets"><b>Erről írnak</b>'+lead.map(x=>'<a href="'+link(x)+'">'+sourceIcon(x.forras)+'<span><strong>'+esc(x.forras)+'</strong><small>'+esc(x.cim)+'</small></span></a>').join('')+'</div></div></section>':'<section class="dailyLead"><div class="loading">Friss hírek betöltése…</div></section>';
 const rightNow='<aside class="nowDesk"><header><span>ÉLŐ HÍRFOLYAM</span><h2>Most történik</h2><b class="livePulse">● FRISS</b></header>'+others.map((g,i)=>'<a class="nowItem" href="'+link(g[0])+'"><time>'+time(g[0].datum)+'</time><span>'+sourceIcon(g[0].forras)+'</span><strong>'+esc(g[0].cim)+'</strong></a>').join('')+'<a class="allNews" href="#otperc">A nap öt fontos híre <b>↓</b></a></aside>';
 const glance='<section class="glance" id="otperc"><header><div><span>AZNAP LÉNYEGE</span><h2>Ma 5 percben</h2></div><p>Öt ügy, amelyet érdemes képben követni.</p></header><div class="glanceGrid">'+digest.map((g,i)=>'<a class="glanceItem g'+i+'" href="'+link(g[0])+'"><b class="glanceNo">0'+(i+1)+'</b>'+artImage(g[0])+'<span class="glanceCopy"><small>'+sourceIcon(g[0].forras)+esc(g[0].forras)+' · '+time(g[0].datum)+'</small><strong>'+esc(g[0].cim)+'</strong>'+coverage(g)+'</span></a>').join('')+'</div></section>';
 const pulse=hot.length?'<section class="pulse" id="porog"><header><span>TÖBB SZERKESZTŐSÉG FIGYELI</span><h2>Mi pörög most?</h2><p>A visszhangzó ügyek, a források saját címeivel.</p></header><div class="pulseGrid">'+hot.map((g,i)=>sharedTile(g,i===0?'pulseLead':'')).join('')+'</div></section>':'';
 const mirror=shared.length?'<section class="mirror" id="ugyanerrol"><header><span>EGY ÜGY · TÖBB NÉZŐPONT</span><h2>Ugyanarról írnak</h2><p>Az eltérő szerkesztőségi címek egymás mellett.</p></header><div class="mirrorGrid">'+shared.map((g,i)=>sharedTile(g,'mirror'+i)).join('')+'</div></section>':'';
 const culture=channel('kultura','Kultúra','cultureDesk',4),sport=channel('sport','Sport','sportDesk',4),economy=channel('gazdasag','Gazdaság','economyDesk',4),tech=channel('tech','Tech és tudomány','techDesk',4);
 return '<div class="newFront">'+leadMarkup+'<div class="topAside">'+rightNow+'</div><div class="ticker"><b>MAI TÉMÁK</b>'+[...new Set([...lead,...hot.flat()])].slice(0,6).map(x=>'<a href="'+link(x)+'">'+sourceIcon(x.forras)+esc(x.cim)+'</a>').join('')+'</div>'+glance+pulse+mirror+'<div class="regions">'+channel('erdely','Erdély','erdelyDesk',5)+channel('magyar','Magyarország','hungaryDesk',4)+channel('vilag','Világ','worldDesk',4)+'</div><div class="subjects">'+economy+sport+culture+tech+'</div>'+roman()+'</div>';
}
let ro=[],roLoading=true;
const original=h=>'<div><small>ROMÁN EREDETIBEN · '+esc(h.forras)+'</small><p lang="ro">'+esc(h.originalTitle)+'</p><a class="cover" target="_blank" rel="noopener noreferrer" href="'+esc(canonicalLink(h.link))+'">Eredeti cikk megnyitása ↗</a></div>';
function roman(){
 const picks=ro.slice(0,3),lead=picks[0];
 const brief=h=>'<article class="pressBrief">'+meta(h)+headline(h)+deck(h)+original(h)+'</article>';
 return '<section class="press" id="roman">'+sectionTitle('Román sajtó magyarul','Magyar összefoglaló · eredeti román forrás')+(lead?'<div class="pressGrid"><article class="pressLead">'+(lead.kep?'<a class="pressPhoto" href="'+esc(canonicalLink(lead.link))+'" target="_blank" rel="noopener noreferrer">'+photo(lead)+'</a>':'')+meta(lead)+headline(lead,'h3')+deck(lead)+original(lead)+'</article><div class="pressSide">'+picks.slice(1).map(brief).join('')+'</div></div>':'<div class="pressEmpty"><p class="deck">'+(roLoading?'A román lapok friss címei érkeznek…':'A lapszemle most nem érhető el.')+'</p></div>')+'</section>';
}
function reader(id){
 const g=groups.find(s=>s.some(h=>h.id===id))||[...ro.map(h=>[h])].find(s=>s[0].id===id);
 if(!g)return '<div class="empty">Ez a hír már nem érhető el a friss válogatásban. <a href="/ujcimlap">Vissza a címlapra ↗</a></div>';
 const h=g.find(x=>x.id===id)||g[0],others=g.filter(x=>x!==h);
 return '<article class="reader"><a class="readerBack" href="/ujcimlap">← NapHíre címlap</a><div class="kicker">'+esc(labels[h.topic]||'Román sajtó magyarul')+'</div>'+meta(h)+'<h1>'+esc(h.cim)+'</h1>'+deck(h)+photo(h)+(h.originalTitle?original(h):'<a class="cover" target="_blank" rel="noopener noreferrer" href="'+esc(canonicalLink(h.link))+'">Eredeti cikk megnyitása ↗</a>')+(others.length?'<section class="readerSources"><h2>Ugyanerről írnak</h2>'+others.map(x=>'<article>'+meta(x)+headline(x)+deck(x)+(x.originalTitle?original(x):'<a class="cover" target="_blank" rel="noopener noreferrer" href="'+esc(canonicalLink(x.link))+'">Eredeti cikk ↗</a>')+'</article>').join('')+'</section>':'')+'</article>';
}
function render(){const route=decodeURIComponent(location.hash.slice(1));$('#page').innerHTML=route.startsWith('cikk/')?reader(route.slice(5)):home();document.title=route.startsWith('cikk/')?'NapHíre — Cikk':'NapHíre — Címlap'}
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
$('#nav').innerHTML='<a href="/ujcimlap">CÍMLAP</a><a href="#erdely">ERDÉLY</a><a href="#magyar">MAGYARORSZÁG</a><a href="#vilag">VILÁG</a><a href="#gazdasag">GAZDASÁG</a><a href="#sport">SPORT</a><a href="#kultura">KULTÚRA</a><a href="#tech">TECH</a><a href="#roman">ROMÁN SAJTÓ</a><a href="#porog">MI PÖRÖG</a><a href="#otperc">MA 5 PERC</a>';
$('#today').textContent=new Date().toLocaleDateString('hu-HU',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
fetch('/api/roman-sajto').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{ro=d.items||[];roLoading=false;if(!location.hash.startsWith('#cikk/'))render()}).catch(()=>{roLoading=false;if(!location.hash.startsWith('#cikk/'))render()});
refresh();setInterval(()=>{if(!document.hidden)refresh()},300000);
