import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSchema } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { EditorState, TextSelection } from '@tiptap/pm/state';
import { seedWorkspace } from '../src/lib/seed';
import { fromText, isRichDocument, uid, workspaceSchema, type RichNode, type Workspace } from '../src/lib/model';
import { addNote, newNote, prepareFolderWork, prepareNoteCopy, preserveNotes } from '../src/lib/personal-notes';
import { editNoteTree, noteDestination } from '../src/lib/note-navigation';
import { insertFolder } from '../src/lib/document-navigation';
import { purgeTrash, trashNote } from '../src/lib/workspace-trash';
import { prepareTemplate } from '../src/lib/workspace-templates';
import { isRejectedWorkspace } from '../src/lib/sync-recovery';
import { captureAgentScope, agentHash, agentMergeRevert, resolveAgentCommit, type AgentOperation } from '../src/lib/writing-agent';
import { bodyMatchCount, firstBodyMatch, textRanges } from '../src/lib/workspace-search';
import { editorExtensions, NoteImage } from '../src/lib/editor-extensions';
import { pasteNoteImages, type NotePasteView } from '../src/lib/note-image-paste';
import { createBackupArchive, readBackup } from '../src/lib/backup';
import { applyWorkspaceEdit, prepareRestoredWorkspace } from '../src/lib/workspace-merge';
import type { ChatMessage } from '../src/lib/ai-conversation';

test('Note table cells and headers accept checklist and image blocks without admitting them in manuscripts',()=>{
  for(const type of ['tableCell','tableHeader']){
    const cell:RichNode={type,content:[
      {type:'taskList',content:[{type:'taskItem',attrs:{checked:true},content:fromText('셀 안의 체크리스트').content}]},
      {type:'noteImage',attrs:{assetId:uid()}},
    ]};

    const doc:RichNode={type:'doc',content:[{type:'table',content:[{type:'tableRow',content:[cell]}]}]};
    assert(isRichDocument(doc,true));
    assert(!isRichDocument(doc));
    cell.content=[{type:'taskItem',content:fromText('목록 밖의 항목').content}];
    assert(!isRichDocument(doc,true));
  }
});

test('Purging the source of a legacy paste retains the image held by a live note',()=>{
  const id=uid(),source={...newNote(),assetIds:[id]},destination=newNote();
  destination.content={type:'doc',content:[{type:'noteImage',attrs:{assetId:id}}]};
  const state=seedWorkspace();
  state.assets.push({id,noteId:source.id,name:'image.png',type:'image/png',size:2});
  const both=addNote(addNote(state,source),destination);
  const purged=purgeTrash(trashNote(both,source.id),[source.id]);
  assert(workspaceSchema.parse(purged).assets.some(a=>a.id===id));
  const template=prepareTemplate(purged,{scope:'notes'},[destination.id],'예전 사본');
  assert.equal(template.copies[0].sourceId,id);
  const removed=purgeTrash(trashNote(purged,destination.id),[destination.id]);
  assert(!removed.assets.some(a=>a.id===id));
});

test('Only a confirmed invalid payload retires the pending save',()=>{
  const data=seedWorkspace(),error=(code:string,message:string)=>Object.assign(new Error(message),{code});
  assert(isRejectedWorkspace(error('P0001','Invalid workspace'),data));
  assert(!isRejectedWorkspace(error('P0001','network failure'),data));
  assert(!isRejectedWorkspace(error('503','Invalid workspace'),data));
  assert(!isRejectedWorkspace(undefined,data));
});

for(const kind of ['work','notes'] as const){
  test('Undo keeps later custom property edits in '+kind,async()=>{
    const state=addNote(seedWorkspace(),{...newNote(),title:'원제',content:fromText('원문')});
    const target=(s:Workspace)=>kind==='work'?s.works[0].documents[0]:s.notes![0];
    const doc=target(state),scope={kind,id:kind==='work'?state.works[0].id:'default'};
    doc.customProperties=[{type:'text',id:uid(),name:'시대',value:'첫 번째'}];
    const snapshot=captureAgentScope(state,scope),hash=await agentHash(snapshot);
    const ops:AgentOperation[]=[{type:'rename',id:doc.id,title:'AI 제목'}];
    const applied=await resolveAgentCommit(state,snapshot,ops,hash,false);
    assert(applied);
    target(applied).customProperties![0].value='두 번째';
    const undo=await resolveAgentCommit(workspaceSchema.parse(applied),snapshot,ops,hash,true);
    assert(undo);
    assert.equal(target(undo).customProperties?.[0].value,'두 번째');
    assert.equal(target(undo).title,doc.title);
  });
}

test('Adjacent search hits remain separate, overlapping terms collapse',()=>{
  const content=fromText('별별별');
  assert.equal(bodyMatchCount(content,['별']),3);
  assert.deepEqual(firstBodyMatch(content,['별']),{from:1,to:2});
  assert.deepEqual(textRanges('별빛',['별','별빛']),[{from:0,to:2}]);
});

const sampleMessages=():ChatMessage[]=>[
  {id:uid(),role:'user',text:'이 초안의 전개를 점검해줘',createdAt:'2026-12-13T00:00:00.000Z'},
  {id:uid(),role:'assistant',result:{review:'전개는 자연스럽습니다.',suggestions:[]},createdAt:'2026-12-13T00:00:01.000Z',provider:'gemini',model:'gemini-2.5-pro',version:'2026-12-13T00:00:00.000Z',sources:[]},
];

test('Undo stops when an AI-created note gained AI chat messages or moved to icebox',async()=>{
  const base=addNote(seedWorkspace(),{...newNote(),title:'기존 노트',content:fromText('기존 본문')});
  const scope={kind:'notes' as const,id:'default'},sectionId=noteDestination(base,{spaceId:'default',parentId:null}).sectionId;
  const snapshot=captureAgentScope(base,scope),hash=await agentHash(snapshot),createdId=uid();
  const ops:AgentOperation[]=[{type:'create',id:createdId,kind:'memo',title:'AI 새 노트',text:'새 초안',parentId:null,sectionId,beforeId:null}];
  const applied=await resolveAgentCommit(base,snapshot,ops,hash,false);
  assert(applied);

  const withChat=structuredClone(applied);
  withChat.notes!.find(n=>n.id===createdId)!.aiMessages=sampleMessages();
  assert.equal(await resolveAgentCommit(workspaceSchema.parse(withChat),snapshot,ops,hash,true),null);
  assert.equal(agentMergeRevert(workspaceSchema.parse(withChat),snapshot,ops),null);

  const archived=structuredClone(applied);
  archived.notes!.find(n=>n.id===createdId)!.box='icebox';
  assert.equal(await resolveAgentCommit(workspaceSchema.parse(archived),snapshot,ops,hash,true),null);
  assert.equal(agentMergeRevert(workspaceSchema.parse(archived),snapshot,ops),null);
});

test('Undo stops when an AI-created work document gained AI conversation, and cleans up empty shells',async()=>{
  const base=seedWorkspace(),work=base.works[0],scope={kind:'work' as const,id:work.id};
  const snapshot=captureAgentScope(base,scope),hash=await agentHash(snapshot),createdId=uid();
  const ops:AgentOperation[]=[{type:'create',id:createdId,kind:'scene',title:'AI 새 장면',text:'새 장면 본문',parentId:null,sectionId:'scene',beforeId:null}];
  const applied=await resolveAgentCommit(base,snapshot,ops,hash,false);
  assert(applied);

  const withChat=structuredClone(applied);
  withChat.works[0].aiConversations=[{docId:createdId,messages:sampleMessages()}];
  assert.equal(await resolveAgentCommit(workspaceSchema.parse(withChat),snapshot,ops,hash,true),null);
  assert.equal(agentMergeRevert(workspaceSchema.parse(withChat),snapshot,ops),null);

  const withEmptyShell=structuredClone(applied);
  withEmptyShell.works[0].aiConversations=[{docId:createdId,messages:[]}];
  const undone=await resolveAgentCommit(workspaceSchema.parse(withEmptyShell),snapshot,ops,hash,true);
  assert(undone);
  assert(!workspaceSchema.parse(undone).works[0].documents.some(d=>d.id===createdId));
  assert(!undone.works[0].aiConversations?.some(c=>c.docId===createdId));
});

test('Legacy cross-note pasted images survive note copy, folder-to-work, and legacy backup merge',()=>{
  const id=uid(),source={...newNote(),title:'원본',assetIds:[id]},destination={...newNote(),title:'붙여넣기 대상'};
  destination.content={type:'doc',content:[{type:'noteImage',attrs:{assetId:id,alt:'legacy.png'}}]};
  const state=seedWorkspace();
  state.assets.push({id,noteId:source.id,name:'legacy.png',type:'image/png',size:2});
  const withFolder=editNoteTree(addNote(state,source),w=>insertFolder(w,'자료 폴더',{parentId:null,sectionId:'notes'}),'default');
  const folderId=withFolder.noteNavigation!.nodes.find(n=>n.type==='folder'&&n.title==='자료 폴더')!.id;
  const both=addNote(withFolder,destination,{spaceId:'default',parentId:folderId});
  const purged=purgeTrash(trashNote(both,source.id),[source.id]);

  const copied=prepareNoteCopy(purged,destination.id,purged.works[0].id,'memo');
  assert.equal(copied.copies.length,1);
  assert.equal(copied.copies[0].sourceId,id);
  const copiedDoc=workspaceSchema.parse(copied.state).works[0].documents.find(d=>d.id===copied.docId)!;
  assert.deepEqual(copiedDoc.assetIds,[copied.copies[0].id]);

  const folderWork=prepareFolderWork(purged,folderId,{title:'폴더 작품',form:'단편'});
  assert.equal(folderWork.copies.length,1);
  assert.equal(folderWork.copies[0].sourceId,id);
  const createdWork=workspaceSchema.parse(folderWork.state).works.find(w=>w.id===folderWork.workId)!;
  assert.deepEqual(createdWork.documents[0].assetIds,[folderWork.copies[0].id]);

  const legacyCandidate={...seedWorkspace(),works:structuredClone(purged.works),notes:undefined,noteNavigation:undefined};
  const merged=preserveNotes(legacyCandidate,purged);
  assert(workspaceSchema.parse(merged).assets.some(a=>a.id===id));
});

test('pasteNoteImages falls back to ProseMirror selection when posAtDOM throws RangeError',async()=>{
  const schema=getSchema([...editorExtensions,NoteImage]);
  const initialDoc=schema.node('doc',null,[schema.node('paragraph',null,[schema.text('기존 글')])]);
  let editorState=EditorState.create({schema,doc:initialDoc,selection:TextSelection.create(initialDoc,1)});
  const foreignId=uid(),copiedId=uid();
  const slice=new Slice(Fragment.from([schema.nodes.noteImage.create({assetId:foreignId,alt:'pasted.png'})]),0,0);
  const focusNode={tag:'unmapped-node'};
  const dispatched:EditorState[]=[];

  const mockView:NotePasteView<{tag:string}>={
    isDestroyed:false,
    editable:true,
    get state(){return editorState;},
    dom:{
      contains:node=>node===focusNode,
      ownerDocument:{getSelection:()=>({isCollapsed:true,focusNode,focusOffset:0})},
    },
    posAtDOM:()=>{throw new RangeError('DOM position not inside the editor');},
    dispatch:tr=>{editorState=editorState.apply(tr);dispatched.push(editorState);},
  };

  let copiedIds:string[]=[];

  const handled=pasteNoteImages(mockView,slice,[],async ids=>{
    copiedIds=ids;

    return new Map([[foreignId,copiedId]]);
  });

  assert.equal(handled,true);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(copiedIds,[foreignId]);
  assert.equal(dispatched.length,1);
  const insertedIds:string[]=[];
  editorState.doc.descendants(node=>{if(node.type.name==='noteImage')insertedIds.push(String(node.attrs.assetId));});
  assert.deepEqual(insertedIds,[copiedId]);
});

function legacyRestoreFixture(candidateAssetCount:number){
  const legacyImageId=uid(),source={...newNote(),title:'원본 노트',assetIds:[legacyImageId]},destination={...newNote(),title:'보존 노트'};
  destination.content={type:'doc',content:[{type:'noteImage',attrs:{assetId:legacyImageId,alt:'kept.png'}}]};
  const current=seedWorkspace();
  current.assets.push({id:legacyImageId,noteId:source.id,name:'kept.png',type:'image/png',size:2});
  const live=purgeTrash(trashNote(addNote(addNote(current,source),destination),source.id),[source.id]);

  const candidate=seedWorkspace(),workId=candidate.works[0].id;
  candidate.notes=undefined;candidate.noteNavigation=undefined;
  candidate.assets=Array.from({length:candidateAssetCount},(_,index)=>({id:uid(),workId,name:`work-${index}.png`,type:'image/png' as const,size:2}));

  return {live,candidate,legacyImageId};
}

test('Restoring a legacy ZIP with 1,999 assets plus 1 preserved note image passes and round-trips through ZIP backup',async()=>{
  const {live,candidate,legacyImageId}=legacyRestoreFixture(1999);
  const merged=prepareRestoredWorkspace(live,candidate);
  assert.equal(merged.assets.length,2000);
  assert(merged.assets.some(a=>a.id===legacyImageId));

  // Applying the validated workspace through StudioProvider.update stays identical and schema-valid.
  const stored=applyWorkspaceEdit(live,()=>merged);
  assert.equal(stored.assets.length,2000);
  const blobs=stored.assets.map(asset=>({id:asset.id,blob:new Blob([new Uint8Array([1,2])],{type:'image/png'})}));
  const archive=await createBackupArchive(stored,[],blobs);
  const reopened=await readBackup(archive.blob);
  assert.equal(reopened.data.assets.length,2000);
  assert(reopened.data.assets.some(a=>a.id===legacyImageId));
});

test('Restoring a legacy ZIP with 2,000 assets plus 1 preserved note image stops before saving',()=>{
  const {live,candidate}=legacyRestoreFixture(2000);
  assert.throws(
    ()=>prepareRestoredWorkspace(live,candidate),
    error=>error instanceof Error&&error.name==='Error'&&/2,001개/.test(error.message)&&/2,000개/.test(error.message),
  );
});

test('Copying a note or folder to a work enforces 200-per-doc and 2,000-total limits with Korean errors',()=>{
  function setup(ownedCount:number,extraWorkspaceAssets=0){
    const legacyId=uid(),source={...newNote(),title:'원본',assetIds:[legacyId]};
    const ownedIds=Array.from({length:ownedCount},()=>uid());
    const target={...newNote(),title:'세계관 메모',assetIds:ownedIds,content:{type:'doc',content:[{type:'noteImage',attrs:{assetId:legacyId,alt:'legacy.png'}}]}};
    const base=seedWorkspace(),workId=base.works[0].id;
    base.assets.push(
      {id:legacyId,noteId:source.id,name:'legacy.png',type:'image/png',size:2},
      ...ownedIds.map((id,i)=>({id,noteId:target.id,name:`own-${i}.png`,type:'image/png' as const,size:2})),
      ...Array.from({length:extraWorkspaceAssets},(_,i)=>({id:uid(),workId,name:`extra-${i}.png`,type:'image/png' as const,size:2})),
    );
    const withFolder=editNoteTree(addNote(base,source),w=>insertFolder(w,'메모 폴더',{parentId:null,sectionId:'notes'}),'default');
    const folderId=withFolder.noteNavigation!.nodes.find(n=>n.type==='folder'&&n.title==='메모 폴더')!.id;
    const state=purgeTrash(trashNote(addNote(withFolder,target,{spaceId:'default',parentId:folderId}),source.id),[source.id]);

    return {state,target,folderId};
  }

  const atLimit=setup(199);
  const singleOk=prepareNoteCopy(atLimit.state,atLimit.target.id,atLimit.state.works[0].id,'memo');
  assert.equal(singleOk.copies.length,200);
  workspaceSchema.parse(singleOk.state);
  const folderOk=prepareFolderWork(atLimit.state,atLimit.folderId,{title:'한도 통과 작품',form:'단편'});
  assert.equal(folderOk.copies.length,200);
  workspaceSchema.parse(folderOk.state);

  const overDoc=setup(200);
  assert.throws(
    ()=>prepareNoteCopy(overDoc.state,overDoc.target.id,overDoc.state.works[0].id,'memo'),
    error=>error instanceof Error&&error.name==='Error'&&error.message.includes('세계관 메모')&&error.message.includes('201개')&&error.message.includes('200개'),
  );
  assert.throws(
    ()=>prepareFolderWork(overDoc.state,overDoc.folderId,{title:'한도 초과 작품',form:'단편'}),
    error=>error instanceof Error&&error.name==='Error'&&error.message.includes('세계관 메모')&&error.message.includes('201개')&&error.message.includes('200개'),
  );

  const overTotal=setup(1,1997);
  assert.equal(overTotal.state.assets.length,1999);
  assert.throws(
    ()=>prepareNoteCopy(overTotal.state,overTotal.target.id,overTotal.state.works[0].id,'memo'),
    error=>error instanceof Error&&error.name==='Error'&&error.message.includes('2,001개')&&error.message.includes('2,000개'),
  );
  assert.throws(
    ()=>prepareFolderWork(overTotal.state,overTotal.folderId,{title:'전체 한도 초과',form:'단편'}),
    error=>error instanceof Error&&error.name==='Error'&&error.message.includes('2,001개')&&error.message.includes('2,000개'),
  );
});

test('Repeated occurrences of the same image in a note body are counted and copied once',()=>{
  const legacyId=uid(),source={...newNote(),title:'원본',assetIds:[legacyId]};

  const destination={...newNote(),title:'중복 이미지 메모',content:{type:'doc',content:[
    {type:'noteImage',attrs:{assetId:legacyId,alt:'dup.png'}},
    {type:'noteImage',attrs:{assetId:legacyId,alt:'dup.png'}},
    {type:'noteImage',attrs:{assetId:legacyId,alt:'dup.png'}},
  ]}};

  const base=seedWorkspace();
  base.assets.push({id:legacyId,noteId:source.id,name:'dup.png',type:'image/png',size:2});
  const withFolder=editNoteTree(addNote(base,source),w=>insertFolder(w,'중복 폴더',{parentId:null,sectionId:'notes'}),'default');
  const folderId=withFolder.noteNavigation!.nodes.find(n=>n.type==='folder'&&n.title==='중복 폴더')!.id;
  const state=purgeTrash(trashNote(addNote(withFolder,destination,{spaceId:'default',parentId:folderId}),source.id),[source.id]);

  const copied=prepareNoteCopy(state,destination.id,state.works[0].id,'memo');
  assert.equal(copied.copies.length,1);
  assert.equal(copied.copies[0].sourceId,legacyId);
  const folderWork=prepareFolderWork(state,folderId,{title:'중복 방지 작품',form:'단편'});
  assert.equal(folderWork.copies.length,1);
  assert.equal(folderWork.copies[0].sourceId,legacyId);
});

