import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE_KEY, preferredPalette, preferredTheme, themeScript, THEME_KEY } from '../src/lib/theme';

function runScript(stored:{theme?:string|null;palette?:string|null},systemDark:boolean,storageFails=false){
  const attributes:Record<string,string>={};
  const values=new Map([[THEME_KEY,stored.theme??null],[PALETTE_KEY,stored.palette??null]]);

  const env={localStorage:{getItem:(key:string)=>{if(storageFails)throw new Error('blocked');

return values.get(key)??null;}},matchMedia:()=>({matches:systemDark}),document:{documentElement:{setAttribute:(name:string,value:string)=>{attributes[name]=value;}}}};

  new Function('localStorage','matchMedia','document',themeScript)(env.localStorage,env.matchMedia,env.document);

  return attributes;
}

test('저장한 밝기를 먼저 쓰고 없으면 기기 설정을 따르며 머리 스크립트도 같은 규칙을 쓴다',()=>{
  for(const theme of ['light','dark',null,'night'])for(const systemDark of [true,false])assert.equal(runScript({theme},systemDark)['data-theme'],preferredTheme(theme,systemDark));
  assert.equal(preferredTheme('dark',false),'dark');assert.equal(preferredTheme(null,true),'dark');assert.equal(preferredTheme('night',false),'light');
  assert.deepEqual(runScript({theme:'dark',palette:'violet'},false,true),{'data-palette':'cassette'});
});

test('색 계열은 저장한 카세트·사이버·잉크·컬럼비아·나사펑크·디젤·누아르·선조 유적·117·붉은 책·에아렌델·바벨·무한·히치하이커·그리드·매트릭스·황금함대·두 태양·제국·오디세이·마더·보라만 인정하고 나머지는 카세트로 시작한다',()=>{
  for(const palette of ['cassette','cyber','ink','columbia','nasapunk','diesel','noir','forerunner','spartan','redbook','silmaril','babel','infinity','hitchhiker','tron','matrix','protoss','tatooine','empire','odyssey','nostromo','violet',null,'orange','Cyber','Ink','nasa','Noir','Spartan','red-book','silmarillion','Babel','aleph','mirror','Infinity','Hitchhiker','guide','Tron','grid','Matrix','neo','Protoss','aiur','Tatooine','tatoine','Empire','sith','Odyssey','hal','2001','Nostromo','alien','mother','inquiry','singularity','essence','relic','orbit','Inquiry','sophon','riftborn','vodyani','endless','Orbit'])assert.equal(runScript({palette},false)['data-palette'],preferredPalette(palette));
  assert.equal(preferredPalette('cassette'),'cassette');assert.equal(preferredPalette('cyber'),'cyber');assert.equal(preferredPalette('ink'),'ink');assert.equal(preferredPalette('columbia'),'columbia');assert.equal(preferredPalette('nasapunk'),'nasapunk');assert.equal(preferredPalette('diesel'),'diesel');assert.equal(preferredPalette('noir'),'noir');assert.equal(preferredPalette('forerunner'),'forerunner');assert.equal(preferredPalette('spartan'),'spartan');assert.equal(preferredPalette('redbook'),'redbook');assert.equal(preferredPalette('silmaril'),'silmaril');assert.equal(preferredPalette('silmarillion'),'cassette');assert.equal(preferredPalette('babel'),'babel');assert.equal(preferredPalette('infinity'),'infinity');assert.equal(preferredPalette('hitchhiker'),'hitchhiker');assert.equal(preferredPalette('Hitchhiker'),'cassette');assert.equal(preferredPalette('tron'),'tron');assert.equal(preferredPalette('matrix'),'matrix');assert.equal(preferredPalette('protoss'),'protoss');assert.equal(preferredPalette('Protoss'),'cassette');assert.equal(preferredPalette('tatooine'),'tatooine');assert.equal(preferredPalette('empire'),'empire');assert.equal(preferredPalette('odyssey'),'odyssey');assert.equal(preferredPalette('nostromo'),'nostromo');assert.equal(preferredPalette('inquiry'),'inquiry');assert.equal(preferredPalette('singularity'),'singularity');assert.equal(preferredPalette('essence'),'essence');assert.equal(preferredPalette('relic'),'relic');assert.equal(preferredPalette('orbit'),'orbit');assert.equal(preferredPalette('sophon'),'cassette');assert.equal(preferredPalette('Orbit'),'cassette');assert.equal(preferredPalette('Matrix'),'cassette');assert.equal(preferredPalette('grid'),'cassette');assert.equal(preferredPalette('aleph'),'cassette');assert.equal(preferredPalette('mirror'),'cassette');assert.equal(preferredPalette('Noir'),'cassette');assert.equal(preferredPalette('orange'),'cassette');assert.equal(preferredPalette('Cyber'),'cassette');assert.equal(preferredPalette(null),'cassette');assert.equal(preferredPalette('violet'),'violet');
  assert.deepEqual(runScript({theme:'light',palette:'cassette'},true),{'data-theme':'light','data-palette':'cassette'});
  assert.deepEqual(runScript({theme:'dark',palette:'violet'},false),{'data-theme':'dark','data-palette':'violet'});
  assert.equal(runScript({},false)['data-palette'],'cassette');
});
