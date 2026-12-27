const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {NHStories}=require('../story-engine.js');
const script=require('node:fs').readFileSync(require.resolve('../iranytu.js'),'utf8');

function open(storage=new Map()){
  const elements=new Map();
  const document={
    querySelector(key){
      if(!elements.has(key))elements.set(key,{setAttribute(){},close(){}});
      return elements.get(key);
    },
    querySelectorAll:()=>[],addEventListener(){}
  };
  const ctx=vm.createContext({
    document,NHStories,URL,window:{addEventListener(){}},location:{hash:'#figyelo'},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    setInterval(){},setTimeout(){},clearTimeout(){},AbortSignal,fetch:()=>new Promise(()=>{})
  });
  vm.runInContext(script,ctx);
  return code=>vm.runInContext(code,ctx);
}
test('Új forrás és módosítás ugyanabban az ügyben, újranyitás és átmeneti kiesés',()=>{
  const data=new Map();
  const setup=`const a={id:'a',cim:'Holnap nyit a híd',lead:'Megnyitják a forgalom előtt.',forras:'Maszol',link:'https://maszol.ro/a',datum:new Date().toISOString()};
    const b={...a,id:'b',link:'https://transtelex.ro/b',forras:'Transtelex'};
    const c={...a,cim:'Hétfőn nyit a híd',lead:'A nyitás késik.'};`;
  const first=open(data);first(setup);
  assert.equal(first('recordRead([a])'),null);
  const run=open(data);run(setup);
  assert.equal(run("diffStory([{...a,datum:'2030-01-02'}],historyRows[0])"),null);
  assert.equal(run("diffStory([b,c],historyRows[0]).items.map(i=>i.kind).join('/')"),'Új forrás/Cím és bevezető módosult');
  run("recordRead([b,c]);recordRead([c])");
  assert.equal(run('diffStory([b,c],historyRows[0])'),null);
  assert.equal(run("previousRead([{...b,id:'d',link:'https://transtelex.ro/d',cim:'Más történet'}])"),undefined);
});
test('Román cím és bevezető változása számít, a fordítás szövegváltozata nem',()=>{
  const run=open();
  run(`const h={id:'ro-1',link:'https://hotnews.ro/example',forras:'HotNews',cim:'Új híd',lead:'Ma nyit.',originalTitle:'Pod nou',originalLead:'Se deschide azi.'};recordRead([h]);`);
  assert.equal(run("diffStory([{...h,cim:'Új hidat adtak át'}],historyRows[0])"),null);
  assert.equal(run("diffStory([{...h,originalTitle:'Pod nou în oraș'}],historyRows[0]).items[0].title"),true);
});
test('A Figyelő ékezet nélkül is talál, egy cikket egyszer számol és újranyitás után emlékszik',()=>{
  const data=new Map();
  const setup="stories=latest=[[{id:'one',cim:'Csíkszeredában új iskola nyílik',lead:'',datum:new Date().toISOString(),link:'https://maszol.ro/one',forras:'Maszol'}]];front=stories[0];byId.set('one',front);render()";
  const run=open(data);
  run(setup);
  run("addWatch('Csikszereda');addWatch('iskola');addWatch('Csíkszereda')");
  assert.equal(run('watches.length'),2);
  assert.equal(run("$('#unseen').textContent"),1);
  run("updateWatch({dataset:{action:'read'}})");
  const again=open(data);
  again(setup);
  assert.equal(again('watches.length'),2);
  assert.equal(again("$('#unseen').textContent"),'');
  again("updateWatch({dataset:{remove:'0'}})");
  assert.equal(again("watches[0].term"),'iskola');
});
test('A Sajtótükör egy lapból egy címet mutat, a közös szavakat biztonságosan kiemeli',()=>{
  const run=open();
  const html=run(`compare([
    {forras:'Maszol',cim:'Új iskola <ma>',link:'https://maszol.ro/new'},
    {forras:'Krónika',cim:'Iskola épül',link:'https://kronika.ro/other'},
    {forras:'Maszol',cim:'Korábbi cím',link:'https://maszol.ro/old'}
  ])`);
  assert.match(html,/<mark>iskola<\/mark> &lt;ma&gt;/);
  assert.doesNotMatch(html,/Korábbi cím/);
  assert.equal(html.split('Eredeti cikk').length,3);
});
