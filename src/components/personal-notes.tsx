'use client';

import { documentSchema } from '@/lib/model';
import { trashRows } from '@/lib/workspace-trash';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ArrowLeft, Cloud, FolderInput, StickyNote, Trash2, Globe2, HardDrive, Inbox, House, Link2, MoreHorizontal, NotebookPen, Pin, PinOff, PanelLeft, Paperclip, Plus, RotateCcw, Search, Settings, SlidersHorizontal, Snowflake, Sparkles, Tag, Waypoints, X } from 'lucide-react';
import { DocumentTree } from './document-tree';
import { WorkspaceTemplates, type TemplateDialogRequest } from './workspace-templates';
import { CustomPropertiesForm, CustomPropertyChips } from './custom-properties';
import { NoteSpaceSwitcher,NoteSpaceForm,type NoteSpaceRequest } from './note-spaces';
import { NotesHome } from './notes-home';
import { NoteCard } from './notes-reference';
import { editNoteTree, moveNote, noteTreeWork, treeDestination, noteSpaceFor, notesInSpace, noteSpaceTitle, resolveNoteNavigation, DEFAULT_NOTE_SPACE, type NoteDestination } from '@/lib/note-navigation';
import { descendantsOf } from '@/lib/document-navigation';
import { useStudio } from './studio-provider';
import { GoogleAccountControl } from './studio-auth';
import { IconButton, Popover, TooltipProvider } from './primitives';
import { RichEditor, type NoteTools } from './rich-editor';
import type { WorkspaceSearchJump } from '@/lib/workspace-search';
import { InternalReferencePanel } from './internal-reference-panel';
import type { InternalReference } from '@/lib/internal-reference-node';
import type { ReferenceTarget } from '@/lib/internal-references';
import { NoteImageView } from './note-image';
import { FolderWorkPopover, NotesImportDialog } from './notes-transfer';
import { noteExtensions } from '@/lib/editor-extensions';
import { textStatistics } from '@/lib/text-statistics';
import { ThemeToggle } from './theme-toggle';
import { useStoredChoice } from './use-app-preferences';
import { NOTE_SPACE_KEY, NOTES_LIST_VIEW_KEY, notesListViews } from '@/lib/app-preferences';
import { useDrawerFocus } from './use-drawer-focus';
import { SidebarResizer, useSidebarStyle } from './sidebar-resizer';
import { filterNotes, noteBacklinks, noteDocument, noteTitle, patchNote } from '@/lib/personal-notes';
import { plainText, wikiReferences, type NovelDocument, type PersonalNote } from '@/lib/model';
import { cloud, cloudConfigured } from '@/lib/cloud';
import { db } from '@/lib/database';
import { Select } from './select';
import { agentSourceOpenSchema } from '@/lib/writing-agent';
import { AgentPanel } from './writing-agent';
import { ReferenceExpandButton, ReferenceResizer, useReferencePanelSize } from './reference-panel-size';

const EMPTY_NOTES:PersonalNote[]=[];

const NOTE_EXTENSIONS=[...noteExtensions,NoteImageView];

const NOTE_LINK_COPY={tool:'노트 링크 추가',title:'노트 연결',select:'연결할 노트',open:'열기'};

type Props={searchJump:WorkspaceSearchJump|null;onSearchJump:()=>void;onSearch:()=>void;activeId:string;captureId:string;importRequested:boolean;onImportOpened:()=>void;onImportBack:()=>void;onSelect:(id:string)=>void;onReturn:()=>void;onNew:(to?:NoteDestination,template?:string)=>void;onOpenWork:(workId:string,docId?:string)=>void};

export function PersonalNotes({searchJump,onSearchJump,onSearch,activeId,captureId,importRequested,onImportOpened,onImportBack,onSelect,onReturn,onNew,onOpenWork}:Props){
  const s=useStudio(),notes=s.state?.notes||EMPTY_NOTES;
  const [selectedSpace,setSelectedSpace]=useState(()=>{try{return localStorage.getItem(NOTE_SPACE_KEY)||DEFAULT_NOTE_SPACE;}catch{return DEFAULT_NOTE_SPACE;}}),[spaceHome,setSpaceHome]=useState(false),[spaceRequest,setSpaceRequest]=useState<NoteSpaceRequest|null>(null);
  const spaces=useMemo(()=>s.state?resolveNoteNavigation(s.state).spaces:[],[s.state]);
  const spaceId=s.state&&activeId&&notes.some(n=>n.id===activeId)?noteSpaceFor(s.state,activeId):spaces.some(space=>space.id===selectedSpace)?selectedSpace:DEFAULT_NOTE_SPACE;
  const space=spaces.find(space=>space.id===spaceId);
  // A note opened from search, a reference or the address keeps the sidebar and the remembered space on its own space.
  useEffect(()=>{setSelectedSpace(spaceId);},[spaceId]);
  useEffect(()=>{try{localStorage.setItem(NOTE_SPACE_KEY,selectedSpace);}catch{}},[selectedSpace]);
  /** Moving needs another space or section to go to. */
  const movable=spaces.length>1||spaces.some(space=>space.sections.length>1);
  const spaceNotes=useMemo(()=>s.state?notesInSpace(s.state,spaceId):EMPTY_NOTES,[s.state,spaceId]);
  const [templateRequest,setTemplateRequest]=useState<TemplateDialogRequest|null>(null);
  const [referencePreview,setReferencePreview]=useState<InternalReference|null>(null);
  useEffect(()=>setReferencePreview(null),[activeId]);
  const [sidebar,setSidebar]=useState(false),[compact,setCompact]=useState(true),[side,setSide]=useState<'links'|'ai'|null>(null);
  const [listView,chooseList]=useStoredChoice(NOTES_LIST_VIEW_KEY,notesListViews,'tree'),[importOpen,setImportOpen]=useState(false),[folderWork,setFolderWork]=useState<{id:string;anchor:HTMLElement|null}|null>(null);
  const [filterOpen,setFilterOpen]=useState(false),[box,setBox]=useState<'all'|'inbox'|'icebox'>('all'),[tag,setTag]=useState(''),[workId,setWorkId]=useState('');
  useEffect(()=>{const navigate=(event:Event)=>{if(!(event instanceof CustomEvent))return;const parsed=agentSourceOpenSchema.safeParse(event.detail);

    if(parsed.success&&parsed.data.scope.kind==='notes'){setSide(null);

if(compact)setSidebar(false);}
  };

window.addEventListener('writing-agent-source',navigate);

return()=>window.removeEventListener('writing-agent-source',navigate);},[compact]);
  const sidebarStyle=useSidebarStyle();
  const sidebarRef=useRef<HTMLElement>(null),closeSidebar=useCallback(()=>setSidebar(false),[]);
  // Settings asks for note import (the studio switches here first) and for this space's templates.
  useEffect(()=>{if(importRequested){setImportOpen(true);onImportOpened();}},[importRequested,onImportOpened]);
  useEffect(()=>{const listener=(event:Event)=>{if(event instanceof CustomEvent&&event.detail==='template')setTemplateRequest({fromSettings:true});};

window.addEventListener('studio-modal',listener);

return()=>window.removeEventListener('studio-modal',listener);},[]);
  const aiRef=useRef<HTMLElement>(null),closeAI=useCallback(()=>setSide(null),[]);const referenceSize=useReferencePanelSize(!!side&&!!activeId);
  useDrawerFocus(compact&&!!side,aiRef,closeAI,side==='links'?'note-links-toggle':'note-ai-toggle');
  useDrawerFocus(compact&&sidebar,sidebarRef,closeSidebar,'sidebar-toggle');
  const visible=useMemo(()=>filterNotes(spaceNotes,{box,tag,workId}),[spaceNotes,box,tag,workId]);
  const eligible=useMemo(()=>visible.map(n=>n.id),[visible]);
  const tree=useMemo(()=>s.state?noteTreeWork(s.state,spaceId):null,[s.state,spaceId]);
  // No note in the address opens the notes home instead of an arbitrary first note.
  const active=activeId?notes.find(n=>n.id===activeId):undefined,readonly=!!s.conflict;
  useEffect(()=>{const media=window.matchMedia('(max-width: 900px)');setCompact(media.matches);setSidebar(!media.matches);const change=()=>{setCompact(media.matches);setSidebar(!media.matches);};

media.addEventListener('change',change);

return()=>media.removeEventListener('change',change);},[]);
  useEffect(()=>{if(searchJump){setSide(null);

if(compact)setSidebar(false);}},[searchJump,compact]);
  const linkTargets=useMemo(()=>notes.filter(n=>n.id!==activeId).map(n=>({...noteDocument(n),category:'노트'})),[notes,activeId]);

  const noteLinkCount=useMemo(()=>{const a=notes.find(n=>n.id===activeId);

if(!a)return 0;const ids=new Set(notes.map(n=>n.id));

return wikiReferences(a.content).filter(id=>ids.has(id)&&id!==a.id).length+noteBacklinks(notes,a.id).length;},[notes,activeId]);

  const activeNoteId=active?.id,addNoteAsset=s.addNoteAsset,copyNoteImages=s.copyNoteImages;
  const noteTools=useMemo<NoteTools|undefined>(()=>activeNoteId?{extensions:NOTE_EXTENSIONS,onImage:file=>addNoteAsset(activeNoteId,file),copyImages:(ids,current)=>copyNoteImages(activeNoteId,ids,current)}:undefined,[activeNoteId,addNoteAsset,copyNoteImages]);

  if(!s.state)return null;
  const works=s.state.works,allTags=[...new Set(notes.flatMap(n=>n.tags))].sort((a,b)=>a.localeCompare(b));
  const inbox=spaceNotes.filter(n=>n.box==='inbox').length,icebox=spaceNotes.length-inbox,filters=(tag?1:0)+(workId?1:0);

  function create(to?:NoteDestination,template?:string){setBox('all');setTag('');setWorkId('');onNew(to??{spaceId,parentId:null},template);

if(compact)setSidebar(false);}

  function move(id:string,to:NoteDestination){try{s.update(state=>moveNote(state,id,to));}catch(e){alert(e instanceof Error?e.message:'노트를 옮기지 못했습니다.');}}

  function selectSpace(id:string){setSelectedSpace(id);setSpaceHome(true);setBox('all');setTag('');setWorkId('');onSelect('');

if(compact)setSidebar(false);}

  function select(id:string){if(id)setSelectedSpace(noteSpaceFor(s.state!,id));else setSpaceHome(false);onSelect(id);

if(compact)setSidebar(false);}

  function previewReference(ref:InternalReference){setReferencePreview(ref);setSide('links');

if(compact)setSidebar(false);}

  function openReferenceTarget(target:ReferenceTarget){if(target.kind==='note')select(target.targetId);else if(target.workId)onOpenWork(target.workId,target.targetId);}

  function patch(id:string,change:Parameters<typeof patchNote>[2]){s.update(state=>patchNote(state,id,change));}

  async function trashNote(id:string){
    await s.trashNote(id);

    if(active?.id===id){onSelect(visible.find(n=>n.id!==id)?.id||notes.find(n=>n.id!==id)?.id||'');setSide(null);}
  }

  async function trashFolder(id:string){
    const removed=descendantsOf(tree!.navigation!,id);
    await s.trashNoteFolder(id);

    if(active&&removed.has(active.id)){onSelect(visible.find(n=>!removed.has(n.id))?.id||notes.find(n=>!removed.has(n.id))?.id||'');setSide(null);}
  }

  return <TooltipProvider><div className="studio notes-workspace">
    {sidebar&&<div className="sidebar-backdrop" aria-hidden="true" onClick={closeSidebar}/>}
    {sidebar&&<aside className="studio-sidebar" ref={sidebarRef} aria-label="노트 탐색" style={sidebarStyle} role={compact?'dialog':undefined} aria-modal={compact||undefined}>
      <div className="sidebar-close"><IconButton label="노트 탐색 닫기" data-drawer-close onClick={closeSidebar}><X size={17}/></IconButton></div>
      <Link className="studio-brand" href="/"><span aria-hidden="true">◌</span>Orbis Tertius</Link><span className="studio-stripes" aria-hidden="true"/>
      <div className="notes-mode segmented" role="group" aria-label="작업 공간"><button type="button" aria-pressed={false} onClick={onReturn}><NotebookPen size={14}/>집필실</button><button type="button" aria-pressed={true}><StickyNote size={14}/>노트</button></div>
      <NoteSpaceSwitcher spaceId={spaceId} readonly={readonly} onSelect={selectSpace} onRequest={setSpaceRequest}/>
      <nav className="studio-tools notes-tools" aria-label="노트 도구">
        <button type="button" className="nav-item" aria-pressed={!active&&!spaceHome} onClick={()=>select('')}><House size={16}/><span>노트 홈</span></button>
        <button type="button" className="nav-item" disabled={readonly} onClick={()=>create()}><Plus size={16}/><span>새 노트</span></button>
        <button type="button" className="nav-item" data-workspace-search-opener onClick={onSearch}><Search size={16}/><span>전체 검색</span><kbd>Ctrl K</kbd></button>
        <div className="notes-views segmented" role="group" aria-label="노트 보기">{([['all','전체',spaceNotes.length],['inbox','수집함',inbox],['icebox','아이스박스',icebox]] as const).map(([value,label,count])=><button type="button" key={value} aria-pressed={box===value} onClick={()=>setBox(value)}>{label}<small>{count}</small></button>)}</div>
        <button type="button" className="nav-item" onClick={()=>window.dispatchEvent(new CustomEvent('studio-modal',{detail:'trash'}))}><Trash2 size={16}/><span>휴지통</span><small>{trashRows(s.state.trash).length}</small></button>
        <button type="button" className="nav-item" data-settings-opener onClick={()=>window.dispatchEvent(new CustomEvent('studio-modal',{detail:'settings:notes'}))}><Settings size={16}/><span>설정</span></button>
      </nav>
      <div className="sidebar-scroll notes-list" aria-label="노트 목록"><div className="notes-list-controls"><div className="notes-list-view segmented" role="group" aria-label="노트 목록 보기"><button type="button" aria-pressed={listView==='tree'} onClick={()=>chooseList('tree')}>폴더</button><button type="button" aria-pressed={listView==='list'} onClick={()=>chooseList('list')}>최근 수정순</button></div><Popover open={filterOpen} onOpenChange={setFilterOpen} title="노트 필터" width={280} align="end" trigger={<IconButton label={filters?`노트 필터 ${filters}개 적용`:'노트 필터'} aria-pressed={!!filters} className="icon-button notes-filter"><SlidersHorizontal size={15}/>{filters>0&&<i className="notes-filter-dot" aria-hidden="true"/>}</IconButton>}>
          <label>태그<Select aria-label="태그로 노트 찾기" value={tag} onChange={value=>setTag(value)}><option value="">모든 태그</option>{allTags.map(value=><option key={value}>{value}</option>)}</Select></label>
          <label>연결된 작품<Select aria-label="연결된 작품으로 노트 찾기" value={workId} onChange={value=>setWorkId(value)}><option value="">모든 작품</option>{works.map(work=><option value={work.id} key={work.id}>{work.title}</option>)}</Select></label>
          <div className="popover-actions"><button type="button" className="button" disabled={!filters} onClick={()=>{setTag('');setWorkId('');}}><RotateCcw size={13}/>필터 초기화</button></div>
        </Popover></div>{listView==='tree'?<DocumentTree key={s.viewKey(spaceId)} work={tree!} query="" activeId={active?.id||''} readonly={readonly} onOpen={select} onChange={edit=>s.update(state=>editNoteTree(state,edit,spaceId))} onRenameDocument={(id,title)=>patch(id,{title})} onTrash={trashNote} onTrashFolder={trashFolder} onTemplate={setTemplateRequest} noteView={{matchingIds:visible.map(n=>n.id),eligibleIds:eligible,filtered:box!=='all'||!!tag||!!workId,onNew:to=>create(treeDestination(to,spaceId)),onFolderWork:(id,anchor)=>setFolderWork({id,anchor}),onMoveSpace:movable?(id,anchor)=>setSpaceRequest({type:'move',id,spaceId,anchor}):undefined}}/>:visible.length?visible.map(note=><NoteCard key={note.id} note={note} current={note.id===active?.id} onOpen={select}/>):<p className="muted notes-empty">{notes.length?'조건에 맞는 노트가 없습니다.':'노트가 없습니다.'}</p>}{listView==='tree'&&!spaceNotes.length&&!tree?.navigation?.nodes.length&&<p className="muted notes-empty">노트가 없습니다.</p>}</div>
      <footer className="sidebar-footer"><div><span className={`save-state ${s.error||s.conflict?'is-error':''}`} aria-live="polite">{cloudConfigured?<Cloud size={14}/>:<HardDrive size={14}/>}<span>{s.status}</span></span><Link className="icon-button" href="/library" aria-label="공개 서재" title="공개 서재"><Globe2 size={16}/></Link><ThemeToggle/></div></footer>
    </aside>}
    {sidebar&&!compact&&<SidebarResizer target={sidebarRef} onCollapse={closeSidebar}/>}
    <main className={`studio-panel ${referenceSize.expanded?'is-covered':''}`}>
      <div className="panel-tabs"><IconButton id="sidebar-toggle" label={sidebar?'사이드바 닫기':'사이드바 열기'} aria-pressed={sidebar} onClick={()=>{setSide(null);setSidebar(v=>!v);}}><PanelLeft size={16}/></IconButton><IconButton label="집필실로 돌아가기" onClick={onReturn}><ArrowLeft size={16}/></IconButton><div className="tab-list"><div className="doc-tab active">{active?<StickyNote size={14}/>:<House size={14}/>}<span>{active?noteTitle(active):spaceHome&&space?noteSpaceTitle(space):'노트 홈'}</span></div></div><span className="tab-spacer"/><GoogleAccountControl/><IconButton label="새 노트" disabled={readonly} onClick={()=>create()}><Plus size={16}/></IconButton></div>
      {s.error&&<button type="button" className="studio-error" onClick={s.clearError}><span>{s.error}</span><X size={14}/></button>}
      {/* Wait for the mobile drawer to restore its trigger before the editor applies a search jump. */}
      {active?<RichEditor searchJump={compact&&sidebar?null:searchJump} onSearchJump={onSearchJump} key={s.viewKey(active.id)} doc={noteDocument(active)} references={{onPreview:previewReference,onConnections:()=>{setReferencePreview(null);setSide(value=>value==='links'&&!referencePreview?null:'links');

if(compact)setSidebar(false);},open:side==='links'}} readonly={readonly} autofocus={active.id===captureId} contentLabel="노트 본문" wiki={linkTargets} onWikiClick={select} linkCopy={NOTE_LINK_COPY} noteTools={noteTools} aiTools={{scope:{noteId:active.id,docId:active.id},onContinue:()=>{setSide('ai');

if(compact)setSidebar(false);}}} onChange={content=>patch(active.id,{content})}
        heading={<NoteHead key={active.id} note={active} spaceTitle={spaces.length>1&&space?noteSpaceTitle(space):undefined} readonly={readonly} links={noteLinkCount} linksOpen={side==='links'} onLinks={()=>{setSide(v=>v==='links'?null:'links');

if(compact)setSidebar(false);}} onPatch={change=>patch(active.id,change)} onOpenWork={onOpenWork} onMoveSpace={movable?anchor=>setSpaceRequest({type:'move',id:active.id,spaceId,anchor}):undefined}/>}
        toolbarEnd={<><span className="char-count" aria-label="글자 수 (공백 포함)">{textStatistics(active.content).charactersWithSpaces.toLocaleString()}자{!sidebar&&<span className="toolbar-status">, {s.status}</span>}</span><span className="toolbar-divider"/><button type="button" id="note-ai-toggle" className="toolbar-text-button" aria-pressed={side==='ai'} onClick={()=>{setSide(v=>v==='ai'?null:'ai');

if(compact)setSidebar(false);}}><Sparkles size={15}/>AI 대화</button></>}/>
        :<NotesHome state={s.state} spaceId={spaceHome?spaceId:undefined} currentSpaceId={spaceId} onSpace={selectSpace} onNewSpace={anchor=>setSpaceRequest({type:'new',spaceId,anchor})} readonly={readonly} onOpen={select} onNew={to=>create(to)} onTemplate={id=>create(undefined,id)} onMove={move} onFolderWork={(id,anchor)=>setFolderWork({id,anchor})}/>}
    </main>
    {side&&active&&<><div className="reference-backdrop" aria-hidden="true" onClick={closeAI}/><aside ref={aiRef} className={`reference-panel ${side==='ai'?'is-chat':''} ${referenceSize.expanded?'is-expanded':''}`} style={referenceSize.style} aria-label="노트 참고 패널" role={compact?'dialog':undefined} aria-modal={compact||undefined}>{!compact&&!referenceSize.expanded&&<ReferenceResizer target={aiRef}/>}<div className="reference-tabs" role="tablist" aria-label="노트 참고 자료">{(['links','ai'] as const).map(p=><button type="button" role="tab" key={p} aria-selected={side===p} onClick={()=>setSide(p)}>{p==='links'?'연결':'AI 대화'}</button>)}<ReferenceExpandButton expanded={referenceSize.expanded} onToggle={referenceSize.toggle}/><IconButton label="노트 참고 패널 닫기" data-drawer-close onClick={closeAI}><X size={15}/></IconButton></div><div className="reference-content">{side==='links'?<><InternalReferencePanel sourceId={active.id} preview={referencePreview} onPreview={setReferencePreview} onOpen={openReferenceTarget} showEmpty={!noteLinkCount}/>{!referencePreview&&noteLinkCount>0&&<NoteLinks note={active} notes={notes} onOpen={select}/>}</>
      :<AgentPanel key={`${s.namespace}-notes-${spaceId}`} scope={{kind:'notes',id:spaceId}} docId={active.id} title={noteTitle(active)} legacy={active.aiMessages||[]} onOpen={id=>{if(notes.some(n=>n.id===id)){select(id);

return true;}

const work=works.find(w=>w.documents.some(d=>d.id===id));

if(work)onOpenWork(work.id,id);

return !!work;}}/>}</div></aside></>}
    {spaceRequest&&<NoteSpaceForm key={`${spaceRequest.type}-${spaceRequest.type==='move'?spaceRequest.id:spaceRequest.spaceId}`} request={spaceRequest} onClose={()=>setSpaceRequest(null)} onSelect={selectSpace} onMoved={(id,destination)=>{setSelectedSpace(destination);

if(active?.id===id||tree?.navigation&&descendantsOf(tree.navigation,id).has(activeId)){setSpaceHome(false);onSelect(activeId);}else selectSpace(destination);}}/>}
    {templateRequest&&<WorkspaceTemplates source={{scope:'notes',spaceId}} request={templateRequest} onClose={()=>setTemplateRequest(null)} onBack={templateRequest.fromSettings?()=>{setTemplateRequest(null);window.dispatchEvent(new CustomEvent('studio-modal',{detail:'settings-return:template'}));}:undefined} onReturnFocus={templateRequest.fromSettings?()=>document.querySelector<HTMLElement>('[data-settings-opener]')?.focus():undefined} onCreated={select}/>}
    <NotesImportDialog spaceId={spaceId} open={importOpen} onClose={()=>setImportOpen(false)} onBack={onImportBack} onReturnFocus={()=>document.querySelector<HTMLElement>('[data-settings-opener]')?.focus()} onImported={()=>{selectSpace(spaceId);setBox('all');setTag('');setWorkId('');chooseList('tree');}}/>
    {folderWork&&<FolderWorkPopover key={folderWork.id} folderId={folderWork.id} anchor={folderWork.anchor} onClose={()=>setFolderWork(null)} onCreated={id=>{setFolderWork(null);onOpenWork(id);}}/>}
  </div></TooltipProvider>;
}

function NoteHead({note,spaceTitle,readonly,links,linksOpen,onLinks,onPatch,onOpenWork,onMoveSpace}:{note:PersonalNote;spaceTitle?:string;readonly:boolean;links:number;linksOpen:boolean;onLinks:()=>void;onPatch:(patch:Parameters<typeof patchNote>[2])=>void;onOpenWork:Props['onOpenWork'];onMoveSpace?:(anchor:HTMLElement|null)=>void}){
  const [propertiesOpen,setPropertiesOpen]=useState(false);
  const s=useStudio(),[panel,setPanel]=useState<'tags'|'works'|'copy'|'files'|null>(null),[draftTag,setDraftTag]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [target,setTarget]=useState(s.state!.works[0].id),[kind,setKind]=useState<NovelDocument['kind']>('memo');
  const available=s.state!.works,targetId=available.some(w=>w.id===target)?target:available[0].id;
  const effectiveReadonly=readonly||busy;
  const chipsRef=useRef<HTMLDivElement>(null),keepMenuFocus=useRef(false);
  const returnToBody=()=>document.querySelector<HTMLElement>('[aria-label="노트 본문"]')?.focus();

  // Menu items open a panel under the chip row; the closing menu must not pull focus back to its trigger.
  function openPanel(next:'files'|'copy'){keepMenuFocus.current=true;setError('');window.setTimeout(()=>setPanel(next),0);}

  function addTag(){const value=draftTag.trim().replace(/^#+/,'');

if(!value)return;

if(value.length>40||note.tags.length>=20){setError('태그는 40자 이하, 최대 20개까지 추가할 수 있습니다.');

return;}

onPatch({tags:[...new Set([...note.tags,value])]});setDraftTag('');setError('');}

  async function download(id:string){try{const meta=s.state!.assets.find(a=>a.id===id);

if(!meta)throw new Error('첨부를 찾지 못했습니다.');let blob=(await db.assets.get([s.namespace,id]))?.blob;

if(!blob&&cloudConfigured){const result=await cloud().storage.from('private-assets').download(`${s.user}/${id}`);

if(result.error)throw result.error;blob=result.data||undefined;}

if(!blob)throw new Error('첨부를 찾지 못했습니다.');const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=meta.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setError(e instanceof Error?e.message:'첨부를 내려받지 못했습니다.');}}

  async function copy(){setBusy(true);setError('');

try{const id=await s.copyNote(note.id,targetId,kind);onOpenWork(targetId,id);}catch(e){setError(e instanceof Error?e.message:'노트를 가져오지 못했습니다.');}finally{setBusy(false);}}

  return <div className="doc-head">
    <span className="doc-kicker">{spaceTitle??'개인 노트'}, {note.box==='icebox'?'아이스박스':'수집함'}</span>
    <input className="doc-title" aria-label="노트 제목" placeholder="제목 (선택)" maxLength={300} value={note.title} disabled={effectiveReadonly} onChange={e=>onPatch({title:e.target.value})} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.closest('.editor-scroll')?.querySelector<HTMLElement>('.manuscript')?.focus();}}}/>
    <div className="doc-chips" ref={chipsRef}>
      <Popover open={panel==='tags'} onOpenChange={open=>{setPanel(current=>open?'tags':current==='tags'?null:current);setError('');}} title="노트 태그" width={320} onReturnFocus={returnToBody} trigger={<button type="button" className="chip" aria-label={note.tags.length?`태그 ${note.tags.length}개`:'태그 추가'}><Tag size={13}/>{note.tags.length?<span className="notes-tag-summary">{note.tags.slice(0,3).map(tag=>`#${tag}`).join(' ')}{note.tags.length>3?` +${note.tags.length-3}`:''}</span>:'태그 추가'}</button>}><div className="notes-popover"><div className="doc-chips">{note.tags.map(tag=><button type="button" className="chip" key={tag} aria-label={`${tag} 태그 제거`} disabled={effectiveReadonly} onClick={()=>onPatch({tags:note.tags.filter(value=>value!==tag)})}>#{tag}<X size={12}/></button>)}</div><form onSubmit={e=>{e.preventDefault();addTag();}} className="notes-tag-form"><input aria-label="새 태그" maxLength={40} placeholder="태그 입력" value={draftTag} disabled={effectiveReadonly} onChange={e=>setDraftTag(e.target.value)}/><button type="submit" className="button" disabled={effectiveReadonly}>추가</button></form>{error&&<p className="danger" role="alert">{error}</p>}</div></Popover>
      <Popover open={panel==='works'} onOpenChange={open=>{setPanel(current=>open?'works':current==='works'?null:current);setError('');}} title="작품에 연결" width={320} onReturnFocus={returnToBody} trigger={<button type="button" className="chip"><Link2 size={13}/>작품 {note.linkedWorkIds.length||'연결'}</button>}><div className="notes-popover">{available.map(work=><label className="check-label" key={work.id}><input type="checkbox" aria-label={`${work.title}에 노트 연결`} disabled={effectiveReadonly} checked={note.linkedWorkIds.includes(work.id)} onChange={e=>onPatch({linkedWorkIds:e.target.checked?[...note.linkedWorkIds,work.id]:note.linkedWorkIds.filter(id=>id!==work.id)})}/>{work.title}</label>)}</div></Popover>
      {links>0&&<button type="button" id="note-links-toggle" className="chip" aria-pressed={linksOpen} onClick={onLinks}><Waypoints size={13}/>노트 링크 {links}</button>}
      {note.assetIds.length>0&&<button type="button" className="chip" onClick={()=>setPanel('files')}><Paperclip size={13}/>첨부 {note.assetIds.length}</button>}
      {note.linkedWorkIds.map(id=>{const work=available.find(w=>w.id===id);

return work?<button type="button" className="chip soft" key={id} onClick={()=>onOpenWork(id)}><Link2 size={13}/>{work.title}</button>:null;})}
      <CustomPropertyChips properties={note.customProperties} onOpen={()=>setPropertiesOpen(true)}/>
      <button type="button" className="chip ghost" aria-expanded={propertiesOpen} onClick={()=>setPropertiesOpen(open=>!open)}><SlidersHorizontal size={13}/>속성</button>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild><button type="button" className="icon-button notes-head-more" aria-label="노트 더 보기" title="노트 더 보기"><MoreHorizontal size={15}/></button></DropdownMenu.Trigger>
        <DropdownMenu.Portal><DropdownMenu.Content className="menu" align="start" sideOffset={4} collisionPadding={12} onCloseAutoFocus={e=>{if(keepMenuFocus.current){e.preventDefault();keepMenuFocus.current=false;}}}>
          <DropdownMenu.Item className="menu-item" disabled={effectiveReadonly} onSelect={()=>onPatch({pinned:!note.pinned})}>{note.pinned?<PinOff size={15}/>:<Pin size={15}/>}{note.pinned?'고정 해제':'노트 홈에 고정'}</DropdownMenu.Item>
          <DropdownMenu.Item className="menu-item" disabled={effectiveReadonly} onSelect={()=>onPatch({box:note.box==='icebox'?'inbox':'icebox'})}>{note.box==='icebox'?<Inbox size={15}/>:<Snowflake size={15}/>}{note.box==='icebox'?'수집함으로 꺼내기':'아이스박스에 넣기'}</DropdownMenu.Item>
          <DropdownMenu.Separator className="menu-separator"/>
          {onMoveSpace&&<DropdownMenu.Item className="menu-item" disabled={effectiveReadonly} onSelect={()=>{keepMenuFocus.current=true;window.setTimeout(()=>onMoveSpace(chipsRef.current),0);}}><FolderInput size={15}/>작업공간으로 이동</DropdownMenu.Item>}
          <DropdownMenu.Item className="menu-item" onSelect={()=>openPanel('files')}><Paperclip size={15}/>이미지 첨부</DropdownMenu.Item>
          <DropdownMenu.Item className="menu-item" disabled={effectiveReadonly} onSelect={()=>openPanel('copy')}><NotebookPen size={15}/>작품으로 가져오기</DropdownMenu.Item>
        </DropdownMenu.Content></DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Popover open={panel==='copy'} onOpenChange={open=>{setPanel(current=>open?'copy':current==='copy'?null:current);setError('');}} anchor={chipsRef} title="작품 문서로 가져오기" description="비공개 문서로 복사" width={320} onReturnFocus={returnToBody}><div className="form-grid"><label>대상 작품<Select aria-label="노트를 가져올 작품" value={targetId} disabled={effectiveReadonly} onChange={value=>setTarget(value)}>{available.map(work=><option key={work.id} value={work.id}>{work.title}</option>)}</Select></label><label>문서 종류<Select aria-label="노트를 가져올 문서 종류" value={kind} disabled={effectiveReadonly} onChange={value=>setKind(documentSchema.shape.kind.parse(value))}><option value="memo">메모와 리서치</option><option value="scene">원고</option><option value="wiki">설정집</option></Select></label><button type="button" className="button" disabled={effectiveReadonly} onClick={()=>void copy()}>{busy?'가져오는 중':'가져오기'}</button>{error&&<p className="danger" role="alert">{error}</p>}</div></Popover>
      <Popover open={panel==='files'} onOpenChange={open=>{setPanel(current=>open?'files':current==='files'?null:current);setError('');}} anchor={chipsRef} title="노트 첨부" width={320} onReturnFocus={returnToBody}><div className="notes-popover">{note.assetIds.map(id=><button type="button" className="reference-card" key={id} onClick={()=>void download(id)}><Paperclip size={14}/><span>{s.state!.assets.find(a=>a.id===id)?.name}</span></button>)}<label className="asset-upload">이미지 첨부<input aria-label="노트 이미지 첨부" type="file" disabled={effectiveReadonly} accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];e.target.value='';

if(!file)return;setBusy(true);setError('');void s.addNoteAsset(note.id,file).catch(e=>setError(e instanceof Error?e.message:'이미지를 첨부하지 못했습니다.')).finally(()=>setBusy(false));}}/></label>{busy&&<p className="muted" role="status">첨부를 저장하는 중입니다.</p>}{error&&<p className="danger" role="alert">{error}</p>}</div></Popover>
    </div>
    {propertiesOpen&&<div className="doc-props"><CustomPropertiesForm properties={note.customProperties} disabled={effectiveReadonly} onChange={customProperties=>onPatch({customProperties})}/></div>}
    <div className="doc-divider"/>
  </div>;
}

/** 이 노트가 가리키는 노트와 이 노트를 가리키는 노트. 노트 본문의 링크(Ctrl+클릭)와 같은 대상을 연다. */
function NoteLinks({note,notes,onOpen}:{note:PersonalNote;notes:PersonalNote[];onOpen:(id:string)=>void}){
  const byId=new Map(notes.map(n=>[n.id,n])),outgoing=wikiReferences(note.content).map(id=>byId.get(id)).filter((n):n is PersonalNote=>!!n&&n.id!==note.id),incoming=noteBacklinks(notes,note.id);

  return <>
    <h3>이 노트가 가리키는 노트 {outgoing.length}</h3>{outgoing.length?outgoing.map(n=><NoteCard key={n.id} note={n} onOpen={onOpen}/>):<p className="muted">연결한 노트가 없습니다.</p>}
    <h3>이 노트를 가리키는 노트 {incoming.length}</h3>{incoming.length?incoming.map(n=><NoteCard key={n.id} note={n} onOpen={onOpen}/>):<p className="muted">이 노트를 가리키는 노트가 없습니다.</p>}
  </>;
}
