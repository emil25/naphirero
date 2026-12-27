const test=require('node:test');
const assert=require('node:assert/strict');
function handler(){
  delete require.cache[require.resolve('../api/roman-sajto.js')];
  return require('../api/roman-sajto.js');
}
function response(){
  return {code:200,status(n){this.code=n;return this},setHeader(){},json(data){this.data=data},end(){}};
}
function sample(url){
  const origin=new URL(url).origin;
  const item=link=>`<item><title><![CDATA[Circulația a fost restricționată]]></title><link>${link}</link><pubDate>${new Date().toUTCString()}</pubDate><description><![CDATA[<p>Alunecarea de teren a afectat și trotuarul din Slănic Moldova.</p>]]></description></item>`;
  return new Response('<rss>'+item(origin+'/example?utm_source=abc')+item('https://example.org/ad')+'</rss>');
}
test('A három román kiadó saját linkjeit tartja meg, a tulajdonnevet is tartalmazó magyar kivonattal',async t=>{
  t.mock.method(global,'fetch',async url=>String(url).includes('mymemory')?
    Response.json({responseStatus:200,responseData:{translatedText:'Korlátozták a közlekedést\nA földcsuszamlás Slănic Moldova járdáját is érintette.'}}):sample(url));
  const res=response();
  await handler()({method:'GET'},res);
  assert.equal(res.data.items.length,3);
  assert.deepEqual(res.data.items.map(h=>h.forras).sort(),['Digi24','G4Media','HotNews']);
  for(const h of res.data.items){
    assert.ok(h.link.endsWith('/example'));
    assert.equal(h.originalTitle,'Circulația a fost restricționată');
    assert.match(h.lead,/Slănic Moldova/);
  }
});
test('Nincs magyar kivonatként megjelenített szolgáltatói hiba vagy eredeti román szöveg',async t=>{
  t.mock.method(global,'fetch',async url=>String(url).includes('mymemory')?
    Response.json({responseStatus:429,quotaFinished:true,responseData:{translatedText:'MYMEMORY WARNING'}}):sample(url));
  const res=response();
  await handler()({method:'GET'},res);
  assert.equal(res.code,503);
  assert.equal(res.data.items,undefined);
});
