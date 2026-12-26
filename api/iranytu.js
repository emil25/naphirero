const {SOURCES, fetchBody, parseFeed, hash} = require('../lib/editor-assistant.cjs');
const {NHStories} = require('../story-engine.js');
const {NHEditorial} = require('../editorial-model.js');

function photoOf(block) {
  const decoded = block.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"');
  for(const [,attrs] of decoded.matchAll(/<(?:enclosure|media:content|media:thumbnail|img)\b([^>]+)>/gi)) {
    if (/\b(?:audio|video)\//i.test(attrs)) continue;
    const url = attrs.match(/\b(?:url|src)=["'](https:\/\/[^"']+)["']/i)?.[1]?.replace(/&amp;/g,'&');
    if(url && !/pixel|\/logo[.-]|gravatar|1x1\./i.test(url)) return url;
  }
  return '';
}

function extract(xml, source, now) {
  const articles = [];
  for(const [item] of xml.matchAll(/<(item|entry)\b[^>]*>[\s\S]*?<\/\1>/gi)) {
    const [row] = parseFeed('<rss>'+item+'</rss>',source,now);
    if(!row || /horoszkóp|szponzorált|\(x\)|nyerőszámok/i.test(row.title)) continue;
    const h = {id:hash(row.link), link:row.link, cim:row.title, lead:row.lead.slice(0,380),
      datum:row.publishedAt, forras:row.source, region:row.region, kep:photoOf(item),
      kategoriak:NHStories.cleanExcerpt(item.match(/<category\b[^>]*>([\s\S]+?)<\/category>/i)?.[1]?.replace(/<!\[CDATA\[|\]\]>/g,''))
    };
    const {section,geo} = NHEditorial.classify(h);
    const regional = /erdély|székely|románi|kolozsvár|bukarest|marosvásárhely|csíkszereda|nagyvárad|RMDSZ/i.test(h.cim);
    h.geo = regional && geo==='magyar' ? 'erdely' : geo;
    const weather = /időjárás|enyhe marad az idő|hidegfront|fagyok érkeznek/i.test(h.cim);
    h.topic = weather ? h.geo : section || h.geo;
    delete h.kategoriak;
    articles.push(h);
    if(articles.length===35)break;
  }
  return articles;
}

async function collect(source) {
  for(const url of source.urls) {
    try {
      const rows = extract(await fetchBody(url,'text',fetch,source.urls.length>1?1400:2300),source,Date.now());
      if(rows.length)return rows;
    } catch { /* One offline publisher must not block other sources. */ }
  }
  return [];
}

module.exports = async function handler(req,res) {
  if(req.method!=='GET')return res.status(405).end();
  const feeds=await Promise.all(SOURCES.map(collect));
  const distinct = new Map(feeds.flat().map(h=>[h.link,h]));
  if(!distinct.size)return res.status(503).json({error:'A források átmenetileg nem elérhetők.'});
  res.setHeader('Cache-Control','public, max-age=15, s-maxage=120, stale-while-revalidate=300');
  return res.json({at:Date.now(),items:[...distinct.values()].sort((a,b)=>Date.parse(b.datum)-Date.parse(a.datum))});
};
