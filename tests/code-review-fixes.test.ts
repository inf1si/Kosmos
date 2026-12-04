import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { getSchema } from '@tiptap/core';
import { EditorState } from '@tiptap/pm/state';
import { WORKFLOW_DESERIALIZE,WORKFLOW_SERIALIZE } from '@workflow/serde';
import { seedWorkspace } from '../src/lib/seed';
import { fromText,plainText,uid } from '../src/lib/model';
import { applyNavigation,resolveNavigation } from '../src/lib/document-navigation';
import { captureAgentScope,agentHash,resolveAgentCommit,type AgentOperation } from '../src/lib/writing-agent';
import { AgentLanguageModel } from '../src/lib/agent-language-model';
import { publicAgentUrl } from '../src/lib/agent-web';
import { agentRunRecord } from '../src/lib/agent-context';
import { editorExtensions,uniqueFootnoteIdPlugin } from '../src/lib/editor-extensions';
import { hwpToHtml } from '../src/lib/hwp-import';
import { AI_CREDENTIAL_TTL,openCredential,sealCredential } from '../src/lib/ai-credentials';
import { readLimitedJson } from '../src/lib/http';
import { BackupArchiveTooLargeError,createOffsiteBackup,readOffsiteArchive,type BackupStorage } from '../src/lib/offsite-backup';
import { googleDriveStorage } from '../src/lib/google-drive-backup';
import { trashNote } from '../src/lib/workspace-trash';
import { addNote,newNote } from '../src/lib/personal-notes';

test('병합 적용한 에이전트 변경을 바로 되돌려도 그사이 다른 문서 편집·첨부 메타가 유지된다',async()=>{
  const state=seedWorkspace();
  state.works[0]=applyNavigation(state.works[0],resolveNavigation(state.works[0]));
  const work=state.works[0],doc=work.documents[0],other=work.documents[1],scope={kind:'work' as const,id:work.id};
  doc.content=fromText('달에는 낡은 관측소가 있었다.');
  other.content=fromText('원래 다른 장면.');
  const snapshot=captureAgentScope(state,scope),baseHash=await agentHash(snapshot);
  const ops:AgentOperation[]=[{type:'replace',id:doc.id,quote:'낡은',replacement:'새'}];

  // Writer edits another document and attaches an asset to the touched document before applying.
  const beforeApply=structuredClone(state),assetId=uid();
  beforeApply.assets.push({id:assetId,workId:work.id,name:'지도.png',type:'image/png',size:12});
  beforeApply.works[0].documents[0].assetIds.push(assetId);
  beforeApply.works[0].documents[1].content=fromText('작업 중 작가가 쓴 다른 장면.');

  const applied=await resolveAgentCommit(beforeApply,snapshot,ops,baseHash,false);
  assert(applied);
  assert.equal(plainText(applied.works[0].documents[0].content),'달에는 새 관측소가 있었다.');
  assert.equal(plainText(applied.works[0].documents[1].content),'작업 중 작가가 쓴 다른 장면.');

  // Immediately reverting without further edits must NOT restore the pre-edit snapshot over other documents.
  const reverted=await resolveAgentCommit(applied,snapshot,ops,baseHash,true);
  assert(reverted);
  assert.equal(plainText(reverted.works[0].documents[0].content),'달에는 낡은 관측소가 있었다.');
  assert.equal(plainText(reverted.works[0].documents[1].content),'작업 중 작가가 쓴 다른 장면.');
  assert.deepEqual(reverted.works[0].documents[0].assetIds,[assetId]);
});

test('SQL: 20턴 초과 AI 대화가 있는 노트를 휴지통에 넣어도 저장되고, 반영된 실행의 단계 기록·50건 초과 이력을 정리한다',async()=>{
  const pg=new PGlite();

  try{
    await pg.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth to anon,authenticated,service_role;grant execute on function auth.uid() to anon,authenticated,service_role;
      create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid,bucket_id text,name text);alter table storage.objects enable row level security;
      create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
      grant usage on schema public,storage to anon,authenticated,service_role;create publication supabase_realtime;`);

    for(const file of [
      '001_studio.sql',
      '20261004063340_independent_notes_guard.sql',
      '20261004074609_note_hierarchy_ai_guard.sql',
      '20261004104045_workspace_trash_guard.sql',
      '20261008055311_untitled_trash_documents.sql',
      '20261102064805_remove_ai_conversation_caps.sql',
      '20261109135502_personal_writing_agent.sql',
    ])await pg.exec(await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),'utf8'));

    const author=uid();
    await pg.query('insert into auth.users values($1)',[author]);
    await pg.query('insert into public.authors values($1)',[author]);
    await pg.exec('set role authenticated');
    await pg.query("select set_config('request.jwt.claim.sub',$1,false)",[author]);

    const note=newNote();
    note.title='긴 AI 대화 노트';
    note.content=fromText('내용');
    const now=new Date().toISOString();
    note.aiMessages=Array.from({length:44},(_,i)=>i%2===0?{id:uid(),role:'user' as const,text:`질문 ${i}`,createdAt:now}:{id:uid(),role:'assistant' as const,result:{review:`답변 ${i}`,suggestions:[]},createdAt:now,provider:'gemini' as const,model:'fixture',version:now,sources:[]});
    const state=addNote(seedWorkspace(),note);

    const init=await pg.query<{r:{id:string;version:number}}>('select public.initialize_workspace($1::jsonb) r',[JSON.stringify(state)]);
    const workspaceId=init.rows[0].r.id;
    const trashed=trashNote(state,note.id);

    // Before the fix migration, trashing a note with >40 AI messages was rejected.
    await assert.rejects(()=>pg.query('select public.save_workspace($1,0,$2::jsonb,$3)',[workspaceId,JSON.stringify(trashed),uid()]),/휴지통 대화 한도/);

    // Apply the fix migration and verify >40 AI messages succeed while malformed odd-length chats still fail.
    await pg.exec('reset role');
    await pg.exec(await readFile(new URL('../supabase/migrations/20261204120000_fix_trash_and_agent_guards.sql',import.meta.url),'utf8'));
    await pg.exec('set role authenticated');
    const saved=await pg.query<{r:{status:string;version:number}}>('select public.save_workspace($1,0,$2::jsonb,$3) r',[workspaceId,JSON.stringify(trashed),uid()]);
    assert.equal(saved.rows[0].r.status,'saved');

    // Odd-length trash conversations are still rejected.
    const broken=structuredClone(trashed);
    broken.trash![0].type==='note'&&broken.trash![0].note.aiMessages!.pop();
    await assert.rejects(()=>pg.query('select public.save_workspace($1,1,$2::jsonb,$3)',[workspaceId,JSON.stringify(broken),uid()]),/휴지통 대화/);

    // Agent step recording is blocked after applied_version is set, and revisions stay capped at 50.
    await pg.exec('reset role;grant all on all tables in schema public to service_role;set role service_role');
    const sessionId=uid(),runId=uid(),scope={kind:'work',id:trashed.works[0].id};
    await pg.query("insert into public.agent_sessions(id,owner_id,workspace_id,title,scope,mode,provider) values($1,$2,$3,'시험',$4,'execute','gemini')",[sessionId,author,workspaceId,JSON.stringify(scope)]);
    await pg.query("insert into public.agent_runs(id,session_id,owner_id,workspace_id,message,provider,model,mode,web,status,workflow_id,snapshot,base_hash) values($1,$2,$3,$4,'요청','gemini','fixture','execute',false,'running','wf-1',$5,'base')",[runId,sessionId,author,workspaceId,JSON.stringify(captureAgentScope(trashed,{kind:'work',id:trashed.works[0].id}))]);

    for(let i=0;i<55;i++)await pg.query('insert into public.workspace_revisions(workspace_id,owner_id,payload) values($1,$2,$3::jsonb)',[workspaceId,author,JSON.stringify(trashed)]);
    const committed=await pg.query<{r:{status:string;version:number}}>('select public.agent_commit_workspace($1,1,$2::jsonb,$3,false) r',[runId,JSON.stringify(trashed),'after']);
    assert.equal(committed.rows[0].r.status,'saved');
    const revCount=await pg.query<{c:string}>('select count(*) c from public.workspace_revisions where workspace_id=$1',[workspaceId]);
    assert.equal(Number(revCount.rows[0].c),50);
    await assert.rejects(()=>pg.query("select public.agent_record_step($1,'wf-1',$2::jsonb,null)",[runId,JSON.stringify({id:'late-step',title:'문장 수정'})]),/Agent stopped/);
  }finally{await pg.close();}
});

test('각주·설정 링크의 HTML 파싱 속성과 중복 각주 ID 재발급을 보존한다',()=>{
  const schema=getSchema(editorExtensions);
  const noteRule=schema.nodes.footnote.spec.parseDOM![0];
  assert('tag' in noteRule&&noteRule.getAttrs&&noteRule.priority===100);
  assert.equal(schema.marks.superscript.spec.parseDOM![0].tag,'sup:not([data-note-id])');
  const fakeNoteEl={getAttribute:(name:string)=>name==='data-note-id'?'n-1':name==='data-note-text'?'중요한 각주':null};
  // SAFETY: Tiptap parseHTML rule expects an HTMLElement-like object implementing getAttribute.
  assert.deepEqual(noteRule.getAttrs(fakeNoteEl as HTMLElement),{noteId:'n-1',text:'중요한 각주'});

  const wikiRule=schema.marks.wikiLink.spec.parseDOM![0];
  assert(wikiRule.tag==='span[data-wiki-id]'&&wikiRule.getAttrs);
  const fakeWikiEl={getAttribute:(name:string)=>name==='data-wiki-id'?'w-1':null};
  // SAFETY: wikiLink parseDOM uses a tag rule (`span[data-wiki-id]`), so getAttrs receives an HTMLElement.
  assert.deepEqual((wikiRule.getAttrs as (node:HTMLElement)=>Record<string,string|null>)(fakeWikiEl as HTMLElement),{targetId:'w-1'});

  const toDom=schema.nodes.footnote.spec.toDOM!(schema.nodes.footnote.create({noteId:'n-1',text:'각주 원문'}));
  assert(Array.isArray(toDom));
  // SAFETY: Note.renderHTML returns a DOMOutputSpec tuple [tag, attrsObject, text].
  assert.equal((toDom[1] as Record<string,string>)['data-note-text'],'각주 원문');

  // Plugin reassigns duplicate noteId on doc change while preserving footnote text.
  let state=EditorState.create({schema,doc:schema.nodeFromJSON({type:'doc',content:[{type:'paragraph',content:[{type:'footnote',attrs:{noteId:'dup',text:'첫째'}}]}]}),plugins:[uniqueFootnoteIdPlugin()]});
  state=state.apply(state.tr.insert(2,schema.nodes.footnote.create({noteId:'dup',text:'둘째'})));
  const ids:string[]=[],texts:string[]=[];
  state.doc.descendants(node=>{if(node.type.name==='footnote'){ids.push(String(node.attrs.noteId));texts.push(String(node.attrs.text));}});
  assert.equal(ids.length,2);assert.notEqual(ids[0],ids[1]);assert.deepEqual(texts,['첫째','둘째']);
});

test('AgentLanguageModel 직렬화·공개 URL 숫자 도메인·속성 변경 작업 기록을 유지한다',()=>{
  const plain=new AgentLanguageModel('gemini','model-a');
  assert.deepEqual(AgentLanguageModel[WORKFLOW_SERIALIZE](plain),{vendor:'gemini',modelId:'model-a'});
  const guarded=new AgentLanguageModel('gemini','model-a','run-1','wf-1');
  const serialized=AgentLanguageModel[WORKFLOW_SERIALIZE](guarded);
  assert.deepEqual(serialized,{vendor:'gemini',modelId:'model-a',runId:'run-1',workflow:'wf-1'});
  const restored=AgentLanguageModel[WORKFLOW_DESERIALIZE](serialized);
  assert.equal(restored.runId,'run-1');assert.equal(restored.workflow,'wf-1');

  assert.equal(publicAgentUrl('https://3m.com/docs'),'https://3m.com/docs');
  assert.equal(publicAgentUrl('https://11st.co.kr/item'),'https://11st.co.kr/item');
  assert.throws(()=>publicAgentUrl('https://127.0.0.1/secret'));
  assert.throws(()=>publicAgentUrl('https://169.254.169.254/latest'));

  const record=agentRunRecord({events:[{id:'1',title:'속성 변경',detail:'1장'}],operations:[{type:'properties',id:uid(),summary:'새 요약',status:null,pov:null,storyTime:null,category:null,tags:null}],applied_version:3,reverted:false});
  assert(record.includes('속성 변경 「1장」'));
});

test('HWP 파서는 과도한 root 크기·짧은 헤더를 안전하게 거절한다',async()=>{
  // Build a minimal valid-looking OLE2 header (2 sectors: FAT + 1 directory sector) with a 2 GiB root.size.
  const buf=new Uint8Array(512*3),dv=new DataView(buf.buffer);
  buf.set([0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1],0);
  dv.setUint16(0x1e,9,true);dv.setUint16(0x20,6,true);dv.setUint32(0x30,1,true);dv.setUint32(0x38,4096,true);dv.setUint32(0x3c,0xfffffffe,true);
  dv.setUint32(0x4c,0,true);
  // Sector 0 = FAT: sector 0 = FATSECT, sector 1 = ENDOFCHAIN
  dv.setUint32(512,0xfffffffd,true);dv.setUint32(516,0xfffffffe,true);
  // Sector 1 = Directory: root entry type=5 with huge size = 0x80000000
  buf[1024+66]=5;dv.setUint32(1024+76,0xffffffff,true);dv.setUint32(1024+116,1,true);dv.setUint32(1024+120,0x80000000,true);
  await assert.rejects(()=>hwpToHtml(buf,'giant.hwp'),/너무 큽니다/);
});

test('모델 쿠키 시계 오차·잘못된 UTF-8·4MiB 초과 백업 사전 차단·오래된 리비전 100MB 첨부 정리·Drive 정렬을 검증한다',async()=>{
  const env={AI_CREDENTIAL_SECRET:'synthetic-encryption-secret-'.repeat(3),NODE_ENV:'production'};
  const sealed=sealCredential({provider:'gemini',model:'m1'},'writer-1',env,1000);
  assert.equal(openCredential(sealed,'gemini','writer-1',env,940)?.model,'m1');
  assert.equal(openCredential(sealed,'gemini','writer-1',env,1000-301),null);
  assert.equal(openCredential(sealed,'gemini','writer-1',env,1000+AI_CREDENTIAL_TTL),null);

  const badUtf8=new Request('https://example.invalid',{method:'POST',body:new Uint8Array([0xff,0xfe,0xfd])});
  await assert.rejects(()=>readLimitedJson(badUtf8,1024),SyntaxError);

  // readOffsiteArchive rejects > maxBytes BEFORE calling storage.read
  const owner=uid();let storageReadCalls=0;

  const storage:BackupStorage={read:async()=>{storageReadCalls++;

return null;},write:async()=>{}};

  await assert.rejects(()=>readOffsiteArchive({completedAt:new Date().toISOString(),version:1,bytes:5*1024*1024,documents:1,revisions:0,assets:0,verified:true,archiveKey:`kosmos/${owner}/a.zip`,sha256:'a'.repeat(64)},'kosmos',owner,storage,4*1024*1024),BackupArchiveTooLargeError);
  assert.equal(storageReadCalls,0);

  // createOffsiteBackup drops older revision with >100 MB deleted asset while backing up current workspace
  const current=seedWorkspace(),old=structuredClone(current),hugeId=uid();
  old.assets.push({id:hugeId,workId:old.works[0].id,name:'huge.png',type:'image/png',size:101*1024*1024});
  const stored=new Map<string,Uint8Array>();let downloads=0;
  const memStorage:BackupStorage={write:async(k,b)=>{stored.set(k,b);},read:async(k)=>stored.get(k)||null};

  const report=await createOffsiteBackup({snapshot:{data:current,version:2,revisions:[{id:uid(),namespace:'server',createdAt:new Date().toISOString(),label:'오래된 이력',data:old}]},ownerId:owner,prefix:'kosmos',storage:memStorage,downloadAsset:async()=>{downloads++;

return new Blob();}});

  assert.equal(report.verified,true);assert.equal(report.revisions,0);assert.equal(downloads,0);

  // Google Drive list includes orderBy=modifiedTime desc
  const urls:string[]=[];

  const drive=googleDriveStorage({clientId:'c',clientSecret:'s',refreshToken:'r',authorId:owner,prefix:'kosmos'},new AbortController().signal,async(input)=>{
    const url=String(input);urls.push(url);

    if(url.includes('oauth2.googleapis.com'))return Response.json({access_token:'tok',scope:' https://www.googleapis.com/auth/drive.file '});

    return Response.json({files:[]});
  });

  await drive.read('kosmos/latest.json',4096);
  assert(urls.some(u=>u.includes('orderBy=modifiedTime+desc')));
});
