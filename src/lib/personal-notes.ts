import { fromText, newDocument, noteSchema, plainText, uid, wikiReferences, workspaceSchema, type AssetMeta, type NovelDocument, type PersonalNote, type RichNode, type Work, type Workspace } from './model';
import { assetSchema } from './model';
import { applySuggestion } from './ai';
import type { ChatMessage } from './ai-conversation';
import { applyNoteNavigation, materializeNoteNavigation, moveNote, noteDestination, noteDocument, noteTitle, noteSpaceTitle, resolveNoteNavigation, type NoteDestination } from './note-navigation';
import { noteTemplates, templateContent } from './note-templates';

export { noteTitle, noteDocument } from './note-navigation';

import { applyNavigation, defaultSections, insertDocument, type DocumentNavigation } from './document-navigation';
import type { ImportBundle } from './interchange';

/** Older cross-note pastes stored the source image ID in the body alone. */
export function noteAttachmentIds(note:PersonalNote,assets:AssetMeta[]){
  const ids=new Set(note.assetIds);

  function visit(node:RichNode){
    if(node.type==='noteImage'){
      const id=String(node.attrs?.assetId);

      if(!ids.has(id)&&assets.some(asset=>asset.id===id&&asset.noteId))ids.add(id);
    }

    node.content?.forEach(visit);
  }

  visit(note.content);

  return [...ids];
}

export function newNote():PersonalNote {
  const now=new Date().toISOString();

  return {id:uid(),title:'',content:fromText(''),tags:[],box:'inbox',linkedWorkIds:[],assetIds:[],createdAt:now,updatedAt:now};
}

/** A quick capture keeps each non-empty line as its own paragraph; the first line becomes the list title. */
export function noteFromText(text:string):PersonalNote {
  const note=newNote(),lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  note.content={type:'doc',content:(lines.length?lines:['']).map(line=>({type:'paragraph',attrs:{blockId:uid()},content:line?[{type:'text',text:line}]:[]}))};

  return note;
}

/** The first body line that is not already shown as the list title. */
export function noteSnippet(note:PersonalNote):string {
  const lines=plainText(note.content).split('\n').map(line=>line.trim()).filter(Boolean);
  const rest=note.title.trim()?lines:lines.slice(1);

  return (rest[0]||'').slice(0,120);
}

/** Same-year dates drop the year: "10월 4일"; older ones keep it: "2025. 3. 2.". */
export function noteDate(iso:string,now=new Date()):string {
  const date=new Date(iso);

if(Number.isNaN(date.getTime()))return '';

  return date.getFullYear()===now.getFullYear()?`${date.getMonth()+1}월 ${date.getDate()}일`:`${date.getFullYear()}. ${date.getMonth()+1}. ${date.getDate()}.`;
}

export function noteFromTemplate(id:string):PersonalNote {
  const template=noteTemplates.find(t=>t.id===id);

if(!template)throw new Error('템플릿을 찾지 못했습니다.');

  return {...newNote(),title:template.title,content:templateContent(template)};
}

export type NoteBoardColumn={key:string;folderId:string|null;spaceId:string;sectionId:string;title:string;notes:PersonalNote[]};

/** Section roots and top-level folders are drop targets; global home spans every space. */
export function noteBoardColumns(state:Workspace,spaceId?:string):NoteBoardColumn[] {
  const nav=resolveNoteNavigation(state),byId=new Map((state.notes||[]).map(n=>[n.id,n])),columns:NoteBoardColumn[]=[];
  const children=new Map<string,typeof nav.nodes>();

  for(const node of nav.nodes){const key=`${node.sectionId}/${node.parentId??''}`;children.set(key,[...(children.get(key)||[]),node]);}

  const collect=(sectionId:string,id:string,out:PersonalNote[])=>{for(const child of children.get(`${sectionId}/${id}`)||[]){const note=byId.get(child.id);

    if(note)out.push(note);collect(sectionId,child.id,out);
  }

return out;};

  for(const space of nav.spaces.filter(s=>!spaceId||s.id===spaceId))for(const section of space.sections){
    const prefix=[...!spaceId&&nav.spaces.length>1?[noteSpaceTitle(space)]:[],...space.sections.length>1?[section.title]:[]];
    const root:NoteBoardColumn={key:`${section.id}/root`,folderId:null,spaceId:space.id,sectionId:section.id,title:[...prefix,'폴더 밖'].join(' / '),notes:[]};

    for(const node of children.get(`${section.id}/`)||[]){
      if(node.type==='folder')columns.push({key:node.id,folderId:node.id,spaceId:space.id,sectionId:section.id,title:[...prefix,node.title].join(' / '),notes:collect(section.id,node.id,[])});
      else{const note=byId.get(node.id);

        if(note)root.notes.push(note);collect(section.id,node.id,root.notes);
      }
    }

    columns.push(root);
  }

  return columns;
}

/** Notes whose body links to this note, most recently edited first. */
export function noteBacklinks(notes:PersonalNote[],id:string):PersonalNote[] {
  return notes.filter(n=>n.id!==id&&wikiReferences(n.content).includes(id)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
}

export function addNote(state:Workspace,note=newNote(),to?:NoteDestination):Workspace {
  if((state.notes?.length||0)>=5000)throw new Error('노트는 최대 5,000개까지 보관할 수 있습니다.');
  const base=materializeNoteNavigation(state),next=materializeNoteNavigation({...base,notes:[...(state.notes||[]),noteSchema.parse(note)]});

  const destination=noteDestination(next,to??{parentId:null}),first=!to||!!to.spaceId&&!to.sectionId&&to.parentId===null&&!to.beforeId;

  return moveNote(next,note.id,first?{...to,...destination,beforeId:base.noteNavigation?.nodes.find(n=>n.parentId===null&&n.sectionId===destination.sectionId)?.id}:to??destination);
}

export function patchNote(state:Workspace,id:string,patch:Partial<Pick<PersonalNote,'title'|'content'|'tags'|'box'|'linkedWorkIds'|'pinned'|'customProperties'>>):Workspace {
  if(!state.notes?.some(note=>note.id===id))throw new Error('노트를 찾지 못했습니다.');

  if(patch.linkedWorkIds?.some(id=>!state.works.some(work=>work.id===id)))throw new Error('연결할 작품을 찾지 못했습니다.');
  // Pinning is a view preference and keeps the note's edit time.
  const touched=Object.keys(patch).some(key=>key!=='pinned');

  return {...state,notes:state.notes.map(note=>note.id===id?noteSchema.parse({...note,...patch,updatedAt:touched?new Date().toISOString():note.updatedAt}):note)};
}

/** Remove only this note; promote its direct children into its previous sibling position. */
export function removeNote(state:Workspace,id:string):Workspace {
  if(!state.notes?.some(note=>note.id===id))throw new Error('삭제할 노트를 찾지 못했습니다.');
  const base=materializeNoteNavigation(state),nav=base.noteNavigation!,node=nav.nodes.find(n=>n.id===id)!;
  const children=nav.nodes.filter(n=>n.parentId===id).map(n=>({...n,parentId:node.parentId}));
  const nodes=nav.nodes.flatMap(n=>n.id===id?children:n.parentId===id?[]:[n]);

  return applyNoteNavigation({...base,notes:base.notes!.filter(note=>note.id!==id),assets:base.assets.filter(asset=>asset.noteId!==id)},{...nav,nodes});
}

export function filterNotes(notes:PersonalNote[],filter:{query?:string;box?:PersonalNote['box']|'all';tag?:string;workId?:string}):PersonalNote[] {
  const words=(filter.query||'').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);

  return notes.filter(note=>{
    if(filter.box&&filter.box!=='all'&&note.box!==filter.box)return false;

    if(filter.tag&&!note.tags.includes(filter.tag))return false;

    if(filter.workId&&!note.linkedWorkIds.includes(filter.workId))return false;
    const text=[note.title,plainText(note.content),...note.tags].join('\n').toLocaleLowerCase();

    return words.every(word=>text.includes(word));
  }).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
}

/** Older backups omit notes. Preserve them and their assets without keeping dangling work links. */
export function preserveNotes(candidate:Workspace,previous:Workspace):Workspace {
  if(candidate.notes!==undefined||previous.notes===undefined)return candidate;
  const works=new Set(candidate.works.map(work=>work.id));
  const notes=structuredClone(previous.notes).map(note=>({...note,linkedWorkIds:note.linkedWorkIds.filter(id=>works.has(id))}));
  const noteIds=new Set(notes.map(note=>note.id)),held=new Set(notes.flatMap(note=>noteAttachmentIds(note,previous.assets)));
  const assets=previous.assets.filter(asset=>asset.noteId&&(noteIds.has(asset.noteId)||held.has(asset.id)));

  return {...candidate,notes,noteNavigation:previous.noteNavigation,assets:[...candidate.assets.filter(asset=>!assets.some(old=>old.id===asset.id)),...structuredClone(assets)]};
}

/**
 * A work document cannot hold note-only blocks: links stay only when they point at the work's settings,
 * checklists become bullet lists and body images become a text line (the image itself is copied as an attachment).
 */
export function noteContentForWork(content:RichNode,allowedWiki:Set<string>,assets:Workspace['assets']):RichNode {
  const copy=structuredClone(content);

  function convert(node:RichNode):RichNode {
    if(node.type==='noteImage'){const name=assets.find(a=>a.id===node.attrs?.assetId)?.name||'이미지';

return {type:'paragraph',attrs:{blockId:uid()},content:[{type:'text',text:`[이미지: ${name}]`}]};}

    const next:RichNode={...node,type:node.type==='taskList'?'bulletList':node.type==='taskItem'?'listItem':node.type};

    if(node.type==='taskItem'){const {checked:_,...attrs}=node.attrs||{};next.attrs=Object.keys(attrs).length?attrs:undefined;}

    if(next.attrs?.blockId)next.attrs={...next.attrs,blockId:uid()};

    if(next.type==='footnote'&&next.attrs)next.attrs={...next.attrs,noteId:uid()};

    if(next.marks)next.marks=next.marks.filter(mark=>mark.type!=='wikiLink'||allowedWiki.has(String(mark.attrs?.targetId)));

    if(next.content)next.content=next.content.map(convert);

    return next;
  }

  return convert(copy);
}

/** Copy content and attachments into a new private work document; the independent source stays intact. */
export function prepareNoteCopy(state:Workspace,noteId:string,workId:string,kind:NovelDocument['kind']) {
  const note=state.notes?.find(n=>n.id===noteId),work=state.works.find(w=>w.id===workId);

  if(!note||!work)throw new Error('노트와 대상 작품을 확인하세요.');

  if(work.documents.length>=5000)throw new Error('작품의 문서는 최대 5,000개까지 추가할 수 있습니다.');
  const doc=newDocument(kind,noteTitle(note));doc.customProperties=structuredClone(note.customProperties);
  doc.content=noteContentForWork(note.content,new Set(work.documents.filter(d=>d.kind==='wiki').map(d=>d.id)),state.assets);

  if(kind==='scene')doc.chapter=work.documents.findLast(d=>d.kind==='scene')?.chapter||'제1부';
  const ownIds=new Set(note.assetIds),sourceIds=noteAttachmentIds(note,state.assets);

  if(sourceIds.length>200)throw new Error(`‘${noteTitle(note)}’에 첨부가 ${sourceIds.length.toLocaleString('ko-KR')}개 있습니다. 문서당 최대 200개까지 복사할 수 있습니다.`);

  if(state.assets.length+sourceIds.length>2000)throw new Error(`복사하면 첨부가 ${(state.assets.length+sourceIds.length).toLocaleString('ko-KR')}개가 됩니다. 작업 공간 첨부는 최대 2,000개입니다.`);
  const copies=sourceIds.map(sourceId=>({sourceId,id:uid()}));doc.assetIds=copies.map(copy=>copy.id);

  const assets=copies.map(copy=>{const meta=state.assets.find(a=>a.id===copy.sourceId&&(ownIds.has(copy.sourceId)?a.noteId===note.id:!!a.noteId));

if(!meta)throw new Error('노트 첨부를 찾지 못했습니다.');

return {id:copy.id,workId,name:meta.name,type:meta.type,size:meta.size};});

  const result={...state,assets:[...state.assets,...assets],works:state.works.map(w=>w.id===workId?insertDocument(w,doc):w),notes:(state.notes||[]).map(n=>n.id===noteId?{...n,linkedWorkIds:[...new Set([...n.linkedWorkIds,workId])],updatedAt:new Date().toISOString()}:n)};

  return {state:workspaceSchema.parse(result),docId:doc.id,copies};
}

/** Old backups retain matching notes' organization and AI records; explicit fields restore exactly. */
export function preserveNoteDetails(candidate:Workspace,previous:Workspace):Workspace {
  const old=new Map((previous.notes||[]).map(n=>[n.id,n]));
  let result={...candidate,notes:candidate.notes?.map(n=>n.aiMessages===undefined&&old.get(n.id)?.aiMessages!==undefined?{...n,aiMessages:structuredClone(old.get(n.id)!.aiMessages)}:n)};

  if(candidate.noteNavigation===undefined&&previous.noteNavigation?.spaces)result={...result,noteNavigation:{version:1,spaces:structuredClone(previous.noteNavigation.spaces),nodes:[]}};

  if(candidate.noteNavigation&&!candidate.noteNavigation.spaces&&previous.noteNavigation?.spaces){
    const before=resolveNoteNavigation(previous),fallback=before.spaces.find(s=>s.id==='default')!.sections[0].id;
    const oldNodes=new Map(before.nodes.map(n=>[n.id,n]));
    const nodes=candidate.noteNavigation.nodes.map(n=>({...n,sectionId:oldNodes.get(n.id)?.sectionId??fallback}));
    const byId=new Map(nodes.map(n=>[n.id,n]));
    result={...result,noteNavigation:{...candidate.noteNavigation,spaces:structuredClone(before.spaces),nodes:nodes.map(n=>({...n,parentId:n.parentId&&byId.get(n.parentId)?.sectionId===n.sectionId?n.parentId:null}))}};
  }

  if(candidate.noteNavigation===undefined&&previous.noteNavigation&&candidate.notes?.some(n=>old.has(n.id))){
    const ids=new Set((candidate.notes||[]).map(n=>n.id));
    const nav=structuredClone(previous.noteNavigation);nav.nodes=nav.nodes.filter(n=>n.type==='folder'||ids.has(n.id));
    const kept=new Set(nav.nodes.map(n=>n.id));

for(const n of nav.nodes)if(n.parentId&&!kept.has(n.parentId))n.parentId=null;
    result={...result,noteNavigation:nav};
  }

  return materializeNoteNavigation(result);
}

export function noteAISources(state:Workspace,noteId:string):NovelDocument[] {
  const note=state.notes?.find(n=>n.id===noteId);

if(!note)throw new Error('노트를 찾지 못했습니다.');

  return [...(state.notes||[]).filter(n=>n.id!==noteId).map(noteDocument),...state.works.filter(w=>note.linkedWorkIds.includes(w.id)).flatMap(w=>w.documents.map(d=>({...d,title:`${w.title} / ${d.title}`.slice(0,300)})))];
}

export function workAISources(state:Workspace,workId:string):NovelDocument[]{
  const work=state.works.find(w=>w.id===workId);

  if(!work)throw new Error('작품을 찾지 못했습니다.');

  return [...work.documents,...(state.notes||[]).map(noteDocument)];
}

export function appendNoteExchange(state:Workspace,id:string,expectedCount:number,question:string,answer:Extract<ChatMessage,{role:'assistant'}>):Workspace {
  const note=state.notes?.find(n=>n.id===id);

if(!note)throw new Error('대화 중 노트를 찾지 못했습니다.');

  if((note.aiMessages?.length||0)!==expectedCount)throw new Error('다른 창에서 대화가 바뀌었습니다. 다시 보내세요.');

  const aiMessages=[...(note.aiMessages||[]),{id:uid(),role:'user' as const,text:question,createdAt:new Date().toISOString()},answer];

  return {...state,notes:state.notes!.map(n=>n.id===id?noteSchema.parse({...n,aiMessages}):n)};
}

export function applyNoteSuggestion(state:Workspace,id:string,message:Extract<ChatMessage,{role:'assistant'}>,index:number):Workspace {
  const note=state.notes?.find(n=>n.id===id);

if(!note)throw new Error('노트를 찾지 못했습니다.');

  if(note.updatedAt!==message.version)throw new Error('답변 이후 노트가 바뀌었습니다. 새로 질문하거나 직접 비교하세요.');
  const suggestion=message.result.suggestions[index];

if(!suggestion)throw new Error('수정안을 찾지 못했습니다.');

  return patchNote(state,id,{content:applySuggestion(note.content,suggestion.quote,suggestion.replacement)});
}

export function clearNoteConversation(state:Workspace,id:string):Workspace {return {...state,notes:(state.notes||[]).map(n=>n.id===id?{...n,aiMessages:[]}:n)};}

/**
 * A folder of ideas becomes a new work: each note is copied to a memo document and sub-folders stay folders under
 * 메모 · 리서치. Notes keep their originals and gain a link to the new work.
 */
export function prepareFolderWork(state:Workspace,folderId:string,target:{title:string;form:Work['form']}) {
  const nav=resolveNoteNavigation(state),folder=nav.nodes.find(n=>n.id===folderId&&n.type==='folder');

  if(!folder||folder.type!=='folder')throw new Error('폴더를 찾지 못했습니다.');

  if(state.works.length>=100)throw new Error('작품은 최대 100개까지 만들 수 있습니다.');
  const title=target.title.trim();

if(!title)throw new Error('작품 제목을 입력하세요.');
  const byId=new Map((state.notes||[]).map(n=>[n.id,n])),workId=uid(),ids=new Map<string,string>(),copies:{sourceId:string;id:string}[]=[];
  const documents:NovelDocument[]=[],assets:AssetMeta[]=[],workNav:DocumentNavigation={version:1,sections:structuredClone(defaultSections),nodes:[]};

  const visit=(parentId:string,parent:string|null)=>{for(const node of nav.nodes.filter(n=>n.parentId===parentId)){
    const id=uid();ids.set(node.id,id);

    if(node.type==='folder')workNav.nodes.push({id,type:'folder',title:node.title,sectionId:'memo',parentId:parent});
    else{const note=byId.get(node.id);

if(!note)continue;const doc=newDocument('memo',noteTitle(note));doc.customProperties=structuredClone(note.customProperties);doc.id=id;doc.content=noteContentForWork(note.content,new Set(),state.assets);

      const noteAssets=noteAttachmentIds(note,state.assets).flatMap(sourceId=>{const meta=state.assets.find(a=>a.id===sourceId);

return meta?[{sourceId,meta}]:[];});

      if(noteAssets.length>200)throw new Error(`‘${noteTitle(note)}’에 첨부가 ${noteAssets.length.toLocaleString('ko-KR')}개 있습니다. 문서당 최대 200개까지 복사할 수 있습니다.`);

      for(const {sourceId,meta} of noteAssets){
        const copy={sourceId,id:uid()};copies.push(copy);doc.assetIds.push(copy.id);assets.push({id:copy.id,workId,name:meta.name,type:meta.type,size:meta.size});
      }

      documents.push(doc);workNav.nodes.push({id,type:'document',sectionId:'memo',parentId:parent});}

    visit(node.id,id);
  }};

  visit(folderId,null);

  if(!documents.length)throw new Error('폴더에 노트가 없습니다.');

  if(state.assets.length+assets.length>2000)throw new Error(`새 작품을 만들면 첨부가 ${(state.assets.length+assets.length).toLocaleString('ko-KR')}개가 됩니다. 작업 공간 첨부는 최대 2,000개입니다.`);
  const work=applyNavigation({id:workId,title:title.slice(0,300),form:target.form,subtitle:'',description:'',documents,publications:[],activePublicationId:null},workNav);
  const noteIds=new Set([...ids.keys()].filter(id=>byId.has(id)));
  const result={...state,works:[...state.works,work],assets:[...state.assets,...assets],notes:(state.notes||[]).map(n=>noteIds.has(n.id)?{...n,linkedWorkIds:[...new Set([...n.linkedWorkIds,workId])]}:n)};

  return {state:workspaceSchema.parse(result),workId,copies};
}

const enexDate=(value?:string)=>{const m=value?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);

return m?new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6])).toISOString():undefined;};

const inlineText=(node:RichNode)=>(node.content||[]).map(c=>c.type==='text'?c.text||'':'').join('');

/**
 * Imported HTML/ENEX keeps checkboxes as ☐/☑ text and images as [첨부: name]. In notes they become a checklist and
 * in-body images again; block and footnote ids are renewed so repeated imports never collide.
 */
export function noteImportContent(content:RichNode,images:Map<string,string>,links=new Map<string,string>()):RichNode {
  const blocks=(nodes:RichNode[]):RichNode[]=>{
    const out:RichNode[]=[];

    for(const raw of nodes){
      const node=renew(raw),text=node.type==='paragraph'?inlineText(node).trim():'';
      const image=text.match(/^\[첨부: (.+)\]$/),todo=node.type==='paragraph'&&/^[☐☑] /.test(inlineText(node));

      if(image&&images.has(image[1])){out.push({type:'noteImage',attrs:{assetId:images.get(image[1]),alt:image[1]}});continue;}

      if(todo){
        const checked=inlineText(node).startsWith('☑');let cut=false;

        const inner=(node.content||[]).map(c=>{if(cut||c.type!=='text')return c;cut=true;const rest=(c.text||'').replace(/^[☐☑] /,'');

return {...c,text:rest};}).filter(c=>c.type!=='text'||c.text);

        const item:RichNode={type:'taskItem',attrs:{checked},content:[{...node,content:inner.length?inner:undefined}]};
        const last=out.at(-1);

if(last?.type==='taskList')last.content!.push(item);else out.push({type:'taskList',content:[item]});continue;
      }

      out.push(node.content&&node.type!=='paragraph'&&node.type!=='heading'?{...node,content:blocks(node.content)}:node);
    }

    return out;
  };

  const renew=(node:RichNode):RichNode=>{
    const next:RichNode={...node};

    if(next.attrs?.blockId)next.attrs={...next.attrs,blockId:uid()};

    if(next.type==='footnote'&&next.attrs)next.attrs={...next.attrs,noteId:uid()};

    // Links between imported files carry the source path; they become note links when that file was imported too.
    if(next.marks)next.marks=next.marks.flatMap(mark=>{if(mark.type!=='wikiLink')return [mark];const id=links.get(String(mark.attrs?.sourceKey||''));

return id?[{type:'wikiLink',attrs:{targetId:id}}]:[];});

    if(next.content&&(next.type==='paragraph'||next.type==='heading'))next.content=next.content.map(renew);

    return next;
  };

  // The editor keeps a paragraph after a trailing list or image; adding it here keeps opening a note from changing it.
  const result=blocks(content.content||[]);

if(result.at(-1)?.type!=='paragraph')result.push({type:'paragraph',attrs:{blockId:uid()}});

  return {...content,content:result};
}

const pageFile=/\.(md|markdown|txt|html?|csv|docx|rtf|hwpx?)$/i;

const folderName=(segment:string)=>segment.replace(/\.(enex|epub|scriv)$/i,'').replace(/\s+[a-f0-9]{32}$/i,'').trim().slice(0,300)||'폴더';

/**
 * The source folders below the bundle's shared root become note folders (one per ENEX file when several are chosen).
 * A folder named like a page next to it holds that page's sub-pages (Notion, Loop exports), so it nests under the note.
 */
export function noteImportTree(pages:{key:string;place?:string}[],ids:Map<string,string>,rootId:string) {
  const places=pages.map(p=>p.place??p.key),dirs=places.map(p=>p.split('/').slice(0,-1));let shared=Math.min(1,dirs[0]?.length||0);

  for(const dir of dirs){let i=0;

while(i<shared&&i<dir.length&&dir[i]===dirs[0][i])i++;shared=i;}

  const byPath=new Map(pages.map((p,i)=>[places[i].replace(pageFile,''),p.key])),nodes:({id:string;type:'folder';title:string;parentId:string}|{id:string;type:'note';parentId:string})[]=[],folderIds=new Map<string,string>();

  for(const [index,page]of pages.entries()){
    let parent=rootId;const dir=dirs[index];

    // Navigation depth is limited to 24; anything deeper stays in the 20th folder.
    for(let depth=shared;depth<Math.min(dir.length,shared+20);depth++){
      const at=dir.slice(0,depth+1).join('/'),owner=byPath.get(at);

      if(owner&&owner!==page.key){parent=ids.get(owner)!;continue;}

      let id=folderIds.get(at);

if(!id){id=uid();folderIds.set(at,id);nodes.push({id,type:'folder',title:folderName(dir[depth]),parentId:parent});}

parent=id;
    }

    nodes.push({id:ids.get(page.key)!,type:'note',parentId:parent});
  }

  // Folders appear where their first file was, so the source order of files and folders is kept.
  return nodes;
}

/** Imported pages become inbox notes in one new top-level folder that keeps the source folders; tags, dates and links between imported files are kept. */
export function prepareNoteImport(state:Workspace,bundle:ImportBundle,folderTitle:string,spaceId='default') {
  const title=folderTitle.trim().slice(0,300)||'가져온 노트';

  if((state.notes?.length||0)+bundle.pages.length>5000)throw new Error('노트는 최대 5,000개까지 보관할 수 있습니다.');
  const folderId=uid(),assetIds=new Map<string,string>(),assets:AssetMeta[]=[],blobs:{id:string;blob:Blob}[]=[],now=new Date().toISOString();
  const noteIds=new Map(bundle.pages.map(page=>[page.key,uid()]));

  const notes:PersonalNote[]=bundle.pages.map(page=>{
    const id=noteIds.get(page.key)!,tags=[...new Set((page.tags||[]).map(t=>t.trim().replace(/^#+/,'').slice(0,40)).filter(Boolean))].slice(0,20);
    const ownAssets:string[]=[],images=new Map<string,string>();

    for(const key of new Set(page.assetKeys)){const asset=bundle.assets.find(a=>a.key===key);

if(!asset)continue;let assetId=assetIds.get(key);

if(!assetId){assetId=uid();assetIds.set(key,assetId);assets.push({id:assetId,noteId:id,name:asset.name,type:assetSchema.shape.type.parse(asset.blob.type),size:asset.blob.size});blobs.push({id:assetId,blob:asset.blob});}

ownAssets.push(assetId);

if(!images.has(asset.name))images.set(asset.name,assetId);}

    const content=noteImportContent(page.content,images,noteIds);

    return noteSchema.parse({id,customProperties:page.customProperties?.map(p=>({...p,id:uid()})),title:page.title.slice(0,300),content,tags,box:'inbox',linkedWorkIds:[],assetIds:ownAssets,createdAt:enexDate(page.created)||now,updatedAt:enexDate(page.updated)||enexDate(page.created)||now});
  });

  if(assets.length+state.assets.length>2000)throw new Error('작업 공간 첨부는 최대 2,000개입니다. 이미지가 적은 파일로 나누어 가져오세요.');
  const base=materializeNoteNavigation(state),nav=structuredClone(base.noteNavigation!);
  const sectionId=noteDestination(state,{spaceId,parentId:null}).sectionId;
  nav.nodes.unshift({id:folderId,sectionId,type:'folder',title,parentId:null},...noteImportTree(bundle.pages,noteIds,folderId).map(n=>({...n,sectionId})));
  const next=applyNoteNavigation({...base,notes:[...notes,...(base.notes||[])],assets:[...base.assets,...assets],updatedAt:now},nav);
  workspaceSchema.parse(next);

  if(new TextEncoder().encode(JSON.stringify(next)).length>19000000)throw new Error('작업 공간 저장 용량(20MB)을 넘습니다. 더 적은 노트를 가져오세요.');

  return {state:next,assets:blobs,folderId,count:notes.length};
}
