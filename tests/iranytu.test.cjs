const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/iranytu.js');

function response(){
  return {
    code:200, headers:{},
    setHeader(key,value){this.headers[key]=value},
    status(code){this.code=code;return this},
    json(data){this.data=data},
    end(){}
  };
}
test('Iránytű – hiányos forráskínálat, duplázás, földrajzi besorolás és kép',async t=>{
  const item=(title,date,slug)=>`<item><title>${title}</title><link>https://index.hu/${slug}</link>
    <pubDate>${date.toUTCString()}</pubDate><media:thumbnail url="https://index.hu/example.jpg"/></item>`;
  const current=item('Új színházi évad kezdődik Kolozsváron',new Date(),'kultura/evad');
  const xml='<rss>'+current+current+
    item('🧡🧡🧡🧡',new Date(),'emoji')+
    item('Nem friss hír a városból',new Date(0),'regi')+
    item('Új hidat adtak át Kolozsváron',new Date(),'hid')+'</rss>';
  t.mock.method(global,'fetch',async url=>{
    if(!url.startsWith('https://index.hu/'))throw Error('offline');
    return new Response(xml);
  });
  const res=response();
  await handler({method:'GET'},res);
  assert.equal(res.code,200);
  assert.deepEqual(res.data.items.map(h=>h.topic),['kultura','erdely']);
  assert.equal(res.data.items[0].kep,'https://index.hu/example.jpg');
  assert.match(res.headers['Cache-Control'],/s-maxage=120/);
});
test('Iránytű – teljes kiesés és tiltott kérés',async t=>{
  t.mock.method(global,'fetch',async ()=>{throw Error('offline')});
  const res=response();
  await handler({method:'GET'},res);
  assert.equal(res.code,503);
  assert.equal(res.data.items,undefined);
  await handler({method:'POST'},res);
  assert.equal(res.code,405);
});
