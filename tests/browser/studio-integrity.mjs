// Local production build with synthetic Supabase responses. Run with tsx, optionally naming one case.
import assert from 'node:assert/strict';
import { trashNote, purgeTrash } from '../../src/lib/workspace-trash.ts';
import { prepareTemplate } from '../../src/lib/workspace-templates.ts';
import { createBackupArchive, readBackup } from '../../src/lib/backup.ts';

import { createRequire } from 'node:module';
import { seedWorkspace } from '../../src/lib/seed.ts';
import { fromText, uid, workspaceSchema, makePublication, plainText } from '../../src/lib/model.ts';
import { addNote, newNote } from '../../src/lib/personal-notes.ts';

const require = createRequire(import.meta.url);

const { chromium } = require(process.env.KOSMOS_PLAYWRIGHT_MODULE || 'playwright-core');

const base = process.env.KOSMOS_TEST_BASE_URL || 'http://127.0.0.1:3210';

const browser = await chromium.launch({ executablePath: process.env.KOSMOS_CHROMIUM_PATH || undefined, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });

const cases=['table','tabs','resolve','retry','fetch','cached','backup','backup-tab-race','publish','publish-refresh','image'];

try{
  if(process.argv[2])assert(cases.includes(process.argv[2]));

  for(const scenario of cases){
    if(process.argv[2]&&scenario!==process.argv[2])continue;
    await run(scenario);
    console.log(scenario,'passed');
  }
}finally{await browser.close();}

async function run(scenario){
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });

  // Older checks start in the editor; the studio home has its own check (studio-home.mjs).
  await context.addInitScript(() => { try { const key = 'kosmos-app-preferences', value = JSON.parse(localStorage.getItem(key) || '{}');

   if (!('studioStart' in value)) localStorage.setItem(key, JSON.stringify({ ...value, studioStart: 'last' })); } catch { /* Storage blocked: the test sees the home and fails loudly. */ } });

  const note=newNote();

  const data=addNote(seedWorkspace(),note);

  data.works[0].documents[0].content=fromText('\n\n기기 원문.');

  const profile = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'synthetic@example.invalid', created_at: '2026-10-04T00:00:00.000Z', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, identities: [] };

  const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url');

  const token = `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ sub: profile.id, exp: Math.floor(Date.now() / 1000) + 3600, role: 'authenticated' })}.synthetic-signature`;

  await context.addInitScript(({ profile, token, key, base }) => location.origin===base&&localStorage.setItem(key, JSON.stringify({ access_token: token, refresh_token: 'synthetic-refresh', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: profile })), { profile, token, base, key: process.env.KOSMOS_TEST_AUTH_STORAGE_KEY || 'sb-krakjollsufgnwealroh-auth-token' });

  const attempts=[],errors=[],publications=[],uploads=[];
  let remote={...structuredClone(data),trash:[]},version=1,backups=0;
  let failedFetch=scenario==='fetch',refuseSave=scenario==='backup';
  const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');

  context.on('page',p=>{
    p.on('pageerror',error=>errors.push(error.message));
    p.on('dialog',async dialog=>{errors.push(dialog.message());await dialog.dismiss();});
  });
  const page=await context.newPage();
  context.setDefaultTimeout(15000);
  await context.routeWebSocket('**/realtime/**',socket=>socket.close());
  await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname;

    if(url.origin===base){
      if(path==='/api/backup/run'){
        backups++;

        return route.fulfill({json:{report:{completedAt:new Date().toISOString(),bytes:1200,documents:3,revisions:1,assets:0,version,verified:true}}});
      }

      if(path==='/api/backup/status')return route.fulfill({json:{configured:true,monitorConfigured:true,report:null}});

      if(path.startsWith('/api/'))return route.fulfill({json:{configured:false}});

      return route.continue();
    }

    if(!url.hostname.endsWith('.supabase.co'))return route.abort();
    let value={};

    if(path.includes('/auth/v1/user'))value=profile;
    else if(path.endsWith('/authors'))value={user_id:profile.id};
    else if(path.includes('/storage/')){
      if(request.method()!=='POST')return route.fulfill({body:image,contentType:'image/png'});
      uploads.push(path.split('/').at(-1));value={Key:path,Id:uid()};
    }else if(path.endsWith('/workspaces')){
      if(failedFetch)return route.fulfill({status:503,json:{message:'synthetic fetch failure'}});
      value=[{id:remote.id,payload:remote,version}];
    }else if(path.endsWith('/publish_work')){
      const input=request.postDataJSON();
      publications.push(input);

      if(input.p_expected_version!==version)return route.fulfill({status:409,json:{code:'40001',message:'Workspace changed'}});
      value=makePublication(remote.works[0],input.p_scene_ids);
    }else if(path.endsWith('/save_workspace')){
      const input=request.postDataJSON();attempts.push(input);

      if(refuseSave)return route.fulfill({status:400,json:{code:'XX000',message:'synthetic save failure'}});

      if(scenario==='retry'&&input.p_request_id===attempts[0].p_request_id)return route.fulfill({status:400,json:{code:'P0001',message:'Invalid workspace'}});

      if(input.p_base_version!==version)value={status:'conflict',version,payload:remote};
      else{remote=workspaceSchema.parse(input.p_payload);version++;value={status:'saved',version};}
    }

    await route.fulfill({json:value});
  });

  const read=async(store='workspaces')=>page.evaluate(name=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('orbit-novel-studio-v1');
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction(name,'readonly'),get=tx.objectStore(name).getAll();
      get.onsuccess=()=>resolve(get.result);get.onerror=()=>reject(get.error);tx.oncomplete=()=>db.close();
    };

    request.onerror=()=>reject(request.error);
  }),store);

  const stored=async()=>(await read())[0];

  const open=async(p=page,noteId)=>{
    await p.goto(base+'/studio'+(noteId?'#notes/'+noteId:''),{waitUntil:'domcontentloaded'});
    await p.locator(noteId?'.notes-workspace .manuscript':'.editor-panes .manuscript').first().waitFor();
  };

  const edit=async(p,text)=>{
    const target=p.locator('.editor-panes .manuscript p').first();
    await target.click();await p.keyboard.press('End');await p.keyboard.insertText(text);
  };

  const modal=detail=>page.evaluate(value=>window.dispatchEvent(new CustomEvent('studio-modal',{detail:value})),detail);

  const synced=async()=>{
    await page.waitForFunction(()=>document.body.textContent.includes('클라우드 동기화됨'));
    const row=await stored();
    assert.equal(row.dirty,false);assert.equal(row.pendingRequest,undefined);assert.equal(row.cloudVersion,version);
  };

  const body=s=>plainText(s.works[0].documents[0].content);

  const editor=page.locator('.notes-workspace .manuscript');

  if(scenario==='table'){
    remote.notes[0].content=fromText('표 앞의 글');
    await open(page,note.id);await editor.locator('p').first().click();
    await page.keyboard.press('End');await page.keyboard.press('Enter');await page.keyboard.insertText('/표');
    await page.getByRole('listbox',{name:'노트 입력 명령'}).waitFor();await page.keyboard.press('Enter');
    await editor.locator('td p').first().click();await page.keyboard.insertText('셀 내용');await synced();
    await page.getByRole('button',{name:'체크리스트',exact:true}).click();
    await editor.locator('td [data-type=taskList]').waitFor();await page.keyboard.press('End');await page.keyboard.insertText(' 최신 문장');
    await synced();assert.match(plainText(remote.notes[0].content),/최신 문장/);
    await page.reload();await editor.getByText('셀 내용 최신 문장',{exact:true}).first().waitFor();
  }else if(scenario==='tabs'){
    await open();
    remote.notes[0].title='다른 기기의 새 제목';version++;
    const second=await context.newPage();await open(second);
    await page.bringToFront();await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await edit(page,'첫 탭의 문장');await synced();
    assert.equal(remote.notes[0].title,'다른 기기의 새 제목');assert.match(body(remote),/첫 탭의 문장/);
    assert.equal(attempts.at(-1).p_base_version,2);
  }else if(scenario==='resolve'){
    await open();const second=await context.newPage();await open(second);
    remote.works[0].documents[0].content=fromText('원격 변경');version++;
    await edit(page,'첫 탭의 문장');
    const conflict=page.getByRole('dialog',{name:'저장 충돌'});await conflict.waitFor();
    await second.locator('.editor-panes .manuscript').getByText('첫 탭의 문장',{exact:true}).first().waitFor();
    await edit(second,'두 번째 탭의 문장');
    await second.waitForFunction(()=>document.body.textContent.includes('전송 대기'));
    await conflict.getByRole('button',{name:'다른 원고를 작업본으로'}).click();
    await conflict.getByText(/다른 창에서 원고가 바뀌었습니다/).waitFor();
    assert.match(body((await stored()).data),/두 번째 탭의 문장/);
    assert((await read('revisions')).some(copy=>body(copy.data).includes('두 번째 탭의 문장')));
    await conflict.getByRole('button',{name:'다른 원고를 작업본으로'}).click();await conflict.waitFor({state:'hidden'});
    assert.equal(body((await stored()).data),'원격 변경');
  }else if(scenario==='retry'){
    await open();await edit(page,'초과 입력');await page.locator('.studio-error').filter({hasText:'저장 용량'}).waitFor();
    assert((await stored()).dirty);await page.keyboard.press('Control+z');await edit(page,'작게 수정함');await synced();
    assert.notEqual(attempts[0].p_request_id,attempts.at(-1).p_request_id);assert.match(body(remote),/작게 수정함/);
    await page.reload();await synced();assert.doesNotMatch(body((await stored()).data),/초과 입력/);
  }else if(scenario==='fetch'||scenario==='cached'){
    if(scenario==='cached'){
      await open();failedFetch=true;await page.reload();
      await page.locator('.studio-error').filter({hasText:'클라우드 연결'}).waitFor();
      await edit(page,'오프라인 입력');await page.waitForFunction(()=>document.body.textContent.includes('전송 대기'));
    }else{
      await page.setViewportSize({width:360,height:800});await page.goto(base+'/studio');
      await page.getByRole('button',{name:'다시 시도'}).waitFor();
      assert.equal(await page.locator('.manuscript').count(),0);
      await page.getByRole('button',{name:'다시 시도'}).click();
      await page.getByRole('button',{name:'다시 시도'}).waitFor();
      assert.equal(await page.locator('.manuscript').count(),0);
      await page.setViewportSize({width:1280,height:900});
    }

    failedFetch=false;await page.evaluate(()=>window.dispatchEvent(new Event('online')));

    if(scenario==='fetch'){await page.locator('.editor-panes .manuscript').first().waitFor();await edit(page,'복구 후 입력');}

    await synced();assert.match(body(remote),/입력/);assert.match(body(remote),/기기 원문/);
  }else if(scenario==='backup'){
    await open();await edit(page,'백업 대상');await modal('backup');
    const button=page.getByRole('button',{name:'지금 클라우드 백업'});await button.click();
    await page.locator('.backup-explanation').getByText(/저장되지 않은 변경/).waitFor();assert.equal(backups,0);
    refuseSave=false;await button.click();await page.locator('.backup-explanation').getByText(/마지막 정상 백업/).waitFor();
    assert.equal(backups,1);assert.match(body(remote),/백업 대상/);
  }else if(scenario==='backup-tab-race'){
    await open();
    const second=await context.newPage();
    await open(second,note.id);
    const legacy=structuredClone(remote);
    delete legacy.notes;delete legacy.noteNavigation;
    legacy.works[0].documents[0].content=fromText('구형 백업 원고');
    const workId=legacy.works[0].id;
    const extraAssets=Array.from({length:3},(_,i)=>({id:uid(),workId,name:`legacy-${i}.png`,type:'image/png',size:image.length}));
    legacy.assets=extraAssets;
    const legacyZip=await createBackupArchive(legacy,[],extraAssets.map(a=>({id:a.id,blob:new Blob([image],{type:'image/png'})})));
    const zipBuffer=Buffer.from(await legacyZip.blob.arrayBuffer());

    // Pre-fill 50 local revisions so an aborted restore must not trim the oldest revision.
    const oldestId=uid();
    await page.evaluate(({oldest,snapshot})=>new Promise((resolve,reject)=>{
      const req=indexedDB.open('orbit-novel-studio-v1');
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction(['workspaces','revisions'],'readwrite');
        const ws=tx.objectStore('workspaces').getAll();
        ws.onsuccess=()=>{
          const ns=ws.result[0].namespace,revs=tx.objectStore('revisions');
          revs.clear();
          const baseTime=Date.parse('2026-01-01T00:00:00.000Z');

          for(let i=0;i<50;i++){
            revs.put({id:i===0?oldest:crypto.randomUUID(),namespace:ns,createdAt:new Date(baseTime+i*1000).toISOString(),label:i===0?'가장 오래된 이력':`기존 이력 ${i}`,data:snapshot});
          }
        };

        tx.oncomplete=()=>{db.close();resolve();};

        tx.onerror=()=>reject(tx.error);
      };
    }),{oldest:oldestId,snapshot:remote});

    await modal('backup');
    await page.getByLabel('백업 ZIP 파일').setInputFiles({name:'legacy-backup.zip',mimeType:'application/zip',buffer:zipBuffer});
    await page.getByText('파일의 무결성을 확인했습니다.').waitFor();

    // 1) Concurrent note created in Tab B while Tab A is inside readBackup(file).
    let releaseRead;
    const readPaused=new Promise(resolve=>{releaseRead=resolve;});
    await page.exposeFunction('__pauseBackupRead',()=>readPaused);
    await page.evaluate(()=>{
      let paused=false;
      const original=Blob.prototype.arrayBuffer;
      Blob.prototype.arrayBuffer=function(){
        const result=original.call(this);

        if(!paused&&this instanceof File&&this.name==='legacy-backup.zip'){
          paused=true;

          return window.__pauseBackupRead().then(()=>result);
        }

        return result;
      };
    });

    await page.getByRole('button',{name:'백업 복원',exact:true}).click();
    await second.locator('.notes-tools').getByRole('button',{name:'새 노트'}).click();
    const noteEditor=second.locator('.notes-workspace .manuscript');
    await noteEditor.waitFor();
    await noteEditor.click();
    await second.keyboard.insertText('ZIP 읽기 중 새 노트');
    await second.waitForFunction(()=>document.body.textContent.includes('전송 대기'));
    releaseRead();
    await page.getByRole('dialog').getByText(/복원하는 동안 원고가 바뀌었습니다/).waitFor();
    assert(((await stored()).data.notes||[]).some(n=>plainText(n.content).includes('ZIP 읽기 중 새 노트')));
    const revsAfterReadAbort=await read('revisions');
    assert.equal(revsAfterReadAbort.length,50);
    assert(revsAfterReadAbort.some(r=>r.id===oldestId));

    // 2) Concurrent note created in Tab B while Tab A is checking backup assets on Storage.
    let releaseUpload;
    let pausedUpload=false;
    const uploadPaused=new Promise(resolve=>{releaseUpload=resolve;});
    await context.route('**/storage/**',async route=>{
      if(!pausedUpload&&route.request().method()!=='POST'){
        pausedUpload=true;
        await uploadPaused;
      }

      await route.fulfill({body:image,contentType:'image/png'});
    });

    await page.getByRole('button',{name:'백업 복원',exact:true}).click();
    await second.locator('.notes-tools').getByRole('button',{name:'새 노트'}).click();
    await noteEditor.waitFor();
    await noteEditor.click();
    await second.keyboard.insertText('업로드 중 새 노트');
    await second.waitForFunction(()=>document.body.textContent.includes('전송 대기'));
    releaseUpload();
    await page.getByRole('dialog').getByText(/복원하는 동안 원고가 바뀌었습니다/).waitFor();
    assert(((await stored()).data.notes||[]).some(n=>plainText(n.content).includes('업로드 중 새 노트')));
    const revsAfterUploadAbort=await read('revisions');
    assert.equal(revsAfterUploadAbort.length,50);
    assert(revsAfterUploadAbort.some(r=>r.id===oldestId));

    // 3) Retrying restore now succeeds and preserves both concurrent notes alongside the restored legacy work.
    await page.getByRole('button',{name:'백업 복원',exact:true}).click();
    await page.getByText('원고와 첨부를 복원했습니다.').waitFor();
    await synced();
    assert((remote.notes||[]).some(n=>plainText(n.content).includes('ZIP 읽기 중 새 노트')));
    assert((remote.notes||[]).some(n=>plainText(n.content).includes('업로드 중 새 노트')));
    assert.match(body(remote),/구형 백업 원고/);
    assert((await read('revisions')).some(r=>r.label==='백업 복원 전 원고'));
  }else if(scenario==='publish'||scenario==='publish-refresh'){
    remote.works[0].documents[0].content=fromText('게시하려는 초안');remote.works[0].documents[0].summary='';
    await open();await modal('publish');await page.locator('.publish-scene').getByText('게시하려는 초안').waitFor();
    remote.works[0].documents[0].content=fromText('검토하지 않은 원고');version++;

    if(scenario==='publish-refresh'){
      await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
      await page.locator('.publish-scene').getByText('검토하지 않은 원고').waitFor();
    }

    await page.getByRole('button',{name:'선택한 문서 게시'}).click();
    await page.getByRole('dialog').getByText(/원고가 바뀌었습니다/).waitFor();

    if(scenario==='publish-refresh')assert.equal(publications.length,0);
    else assert.equal(publications[0].p_expected_version,1);
    assert.equal(await page.getByText(/새 공개 판본을 만들었습니다/).count(),0);
    await page.reload();await page.locator('.editor-panes .manuscript').first().waitFor();await modal('publish');
    await page.getByRole('button',{name:'선택한 문서 게시'}).click();await page.getByText(/새 공개 판본을 만들었습니다/).waitFor();
    assert.equal(publications.at(-1).p_expected_version,2);
  }else if(scenario==='image'){
    const destination={...newNote(),title:'붙여넣을 노트',content:fromText('대상 노트')},pic=uid();
    remote.notes[0].title='원본 이미지 노트';
    remote.notes[0].content={type:'doc',content:[...fromText('앞').content,{type:'noteImage',attrs:{assetId:pic,alt:'sample.png'}},...fromText('뒤').content]};
    remote.notes[0].assetIds=[pic];remote.assets=[{id:pic,noteId:note.id,type:'image/png',size:image.length,name:'sample.png'}];
    remote=workspaceSchema.parse(addNote(remote,destination));
    await open(page,note.id);await editor.locator('img').waitFor();await editor.locator('p').first().click();
    await page.keyboard.press('Control+a');await page.keyboard.press('Control+c');
    await page.evaluate(id=>{window.location.hash='notes/'+id;},destination.id);
    await editor.getByText('대상 노트',{exact:true}).click();await page.keyboard.press('End');await page.keyboard.press('Control+v');
    await editor.locator('img').waitFor();await synced();
    const pasted=remote.notes.find(n=>n.id===destination.id);
    assert.match(plainText(pasted.content),/^대상 노트\s*앞/);
    assert.equal(pasted.assetIds.length,1);assert.notEqual(pasted.assetIds[0],pic);
    assert.deepEqual(uploads,pasted.assetIds);assert(JSON.stringify(pasted.content).includes(pasted.assetIds[0]));
    await page.keyboard.press('Control+z');await editor.locator('img').waitFor({state:'detached'});
    await page.keyboard.press('Control+y');await editor.locator('img').waitFor();await synced();
    assert.deepEqual(uploads,pasted.assetIds);
    prepareTemplate(remote,{scope:'notes'},[destination.id],'사진');
    const purged=purgeTrash(trashNote(remote,note.id),[note.id]);

    const blobs=await page.evaluate(()=>new Promise(resolve=>{
      const req=indexedDB.open('orbit-novel-studio-v1');
      req.onsuccess=()=>{
        const all=req.result.transaction('assets').objectStore('assets').getAll();
        all.onsuccess=async()=>resolve(await Promise.all(all.result.map(async row=>({id:row.id,bytes:[...new Uint8Array(await row.blob.arrayBuffer())]}))));
      };
    }));

    const archive=await createBackupArchive(purged,[],blobs.map(({id,bytes})=>({id,blob:new Blob([Uint8Array.from(bytes)],{type:'image/png'})})));
    const restored=await readBackup(archive.blob);
    assert.equal(restored.assets.length,1);assert.equal(restored.assets[0].id,pasted.assetIds[0]);
    assert.deepEqual(Buffer.from(await restored.assets[0].blob.arrayBuffer()),image);
    await page.reload();await editor.locator('img').waitFor();
    assert.equal(await editor.locator('img').count(),1);
  }

  assert.deepEqual(errors,[]);await context.close();
}
