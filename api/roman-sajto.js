const {NHStories:{canonicalLink,cleanExcerpt}}=require('../story-engine.js');
const {hash}=require('../lib/editor-assistant.cjs');
const feeds=[
  ['Digi24','https://www.digi24.ro/rss'],
  ['HotNews','https://hotnews.ro/feed'],
  ['G4Media','https://www.g4media.ro/feed']
];
const memory=new Map();
const text=value=>cleanExcerpt(String(value||'').replace(/<!\[CDATA\[|\]\]>/g,'')).replace(/\s+/g,' ').trim();
const tag=(item,key)=>text(item.match(new RegExp('<'+key+'\\b[^>]*>([\\s\\S]*?)</'+key+'>','i'))?.[1]);

function shorten(value,limit){
  if(value.length<=limit)return value;
  const cut=value.slice(0,limit-1);
  return cut.slice(0,cut.lastIndexOf(' ')>limit/2?cut.lastIndexOf(' '):cut.length)+'…';
}
async function collect([forras,feed]){
  const r=await fetch(feed,{redirect:'error',signal:AbortSignal.timeout(3000),headers:{Accept:'application/rss+xml, application/xml, text/xml'}});
  if(!r.ok||Number(r.headers.get('content-length'))>2000000)return [];
  const xml=await r.text();
  if(Buffer.byteLength(xml)>2000000)return [];
  const rows=[];
  for(const [item] of xml.matchAll(/<item\b[^>]*>[\s\S]*?<\/item>/gi)){
    const link=canonicalLink(tag(item,'link'));
    if(!link||new URL(link).origin!==new URL(feed).origin||new URL(link).pathname==='/')continue;
    const at=Date.parse(tag(item,'pubDate'));
    const originalTitle=tag(item,'title');
    const desc=tag(item,'description').split(/(?:The post|Articolul .* a apărut prima dată|Citește și|Citeşte şi)/i)[0].trim();
    if(!Number.isFinite(at)||at>Date.now()+300000||at<Date.now()-48*3600000||
       originalTitle.length<16||desc.length<25||/advertorial|publicitate|\(P\)|horoscop|sponsorizat/i.test(originalTitle))continue;
    const first=desc.match(/^.{45,240}?[.!?](?=\s|$)/u)?.[0]||shorten(desc,190);
    const title=shorten(originalTitle,190);
    let originalLead=first;
    while(Buffer.byteLength(title+'\n'+originalLead)>480&&originalLead.length>30)originalLead=shorten(originalLead,originalLead.length-15);
    if(Buffer.byteLength(title+'\n'+originalLead)>480)continue;
    rows.push({id:'ro-'+hash(link),link,forras,datum:new Date(at).toISOString(),originalTitle,originalLead,topic:'roman',geo:'roman',region:'roman'});
    if(rows.length===12)break;
  }
  return rows.sort((a,b)=>b.datum.localeCompare(a.datum)).slice(0,2);
}

async function translated(input){
  if(memory.has(input))return memory.get(input);
  const target=new URL('https://api.mymemory.translated.net/get');
  target.searchParams.set('langpair','ro|hu');
  target.searchParams.set('q',input);
  const response=await fetch(target,{signal:AbortSignal.timeout(4800),redirect:'error'});
  if(!response.ok)throw Error('translation unavailable');
  const data=await response.json();
  const result=data.responseData?.translatedText?.trim();
  if(data.quotaFinished||Number(data.responseStatus)!==200||!result||result===input||
     /mymemory warning|query length|limit exceeded|invalid language/i.test(result))throw Error('translation rejected');
  memory.set(input,result);
  if(memory.size>256)memory.delete(memory.keys().next().value);
  return result;
}
async function translate(row){
  const title=shorten(row.originalTitle,190);
  const hu=await translated(title+'\n'+row.originalLead);
  const [cim,...lines]=hu.split(/\r?\n/).map(text).filter(Boolean);
  const lead=lines.join(' ');
  if(!cim||!lead||cim===title||lead===row.originalLead)return null;
  return {...row,cim,lead};
}
let inFlight,edition;
async function editionNow(){
  const rows=(await Promise.all(feeds.map(f=>collect(f).catch(()=>[])))).flat();
  const distinct=[...new Map(rows.map(h=>[h.id,h])).values()];
  const items=(await Promise.all(distinct.map(row=>translate(row).catch(()=>null)))).filter(Boolean);
  items.sort((a,b)=>b.datum.localeCompare(a.datum));
  return {at:Date.now(),items,missing:distinct.length-items.length};
}
module.exports=async function handler(req,res){
  if(req.method!=='GET')return res.status(405).end();
  if(!edition||Date.now()-edition.at>900000){
    if(!inFlight)inFlight=editionNow().finally(()=>{inFlight=null});
    const result=await inFlight;
    if(result.items.length)edition=result;
  }
  if(!edition||Date.now()-edition.at>86400000)return res.status(503).json({error:'A magyar fordítás most nem érhető el.'});
  res.setHeader('Cache-Control','public, max-age=120, s-maxage=900, stale-while-revalidate=1800');
  return res.json(edition);
};
