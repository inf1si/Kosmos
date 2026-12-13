import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seedWorkspace } from '../src/lib/seed';
import { fromText, isRichDocument, uid, workspaceSchema, type RichNode, type Workspace } from '../src/lib/model';
import { addNote, newNote } from '../src/lib/personal-notes';
import { purgeTrash, trashNote } from '../src/lib/workspace-trash';
import { prepareTemplate } from '../src/lib/workspace-templates';
import { isRejectedWorkspace } from '../src/lib/sync-recovery';
import { captureAgentScope, agentHash, resolveAgentCommit, type AgentOperation } from '../src/lib/writing-agent';
import { bodyMatchCount, firstBodyMatch, textRanges } from '../src/lib/workspace-search';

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
