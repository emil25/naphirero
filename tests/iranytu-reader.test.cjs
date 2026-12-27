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
