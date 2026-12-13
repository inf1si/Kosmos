'use client';

import { documentSchema, documentTitle } from '@/lib/model';
import { trashRows } from '@/lib/workspace-trash';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, CassetteTape, ChevronLeft, ChevronRight, ChevronsUpDown, Clock3, Cloud, Columns2, FileText, Globe2, Grid3x3, HardDrive, House, LayoutGrid, Link2, Lock, Maximize2, MoreHorizontal, Network, NotebookPen, PanelLeft, PanelRight, Paperclip, Plus, Save, Search, Send, Settings, Settings2, SlidersHorizontal, Sparkles, StickyNote, Trash2, User, X } from 'lucide-react';
import { useStudio } from './studio-provider';
import { useDismiss } from './use-dismiss';
import { TooltipProvider, IconButton, Modal } from './primitives';
import { RichEditor } from './rich-editor';
import { EditorTabs } from './editor-tabs';
import { WorkspaceSearch,openWorkspaceSearch } from './workspace-search';
import type { WorkspaceSearchJump,WorkspaceSearchHit } from '@/lib/workspace-search';
import { InternalReferencePanel } from './internal-reference-panel';
import type { InternalReference } from '@/lib/internal-reference-node';
import type { ReferenceTarget } from '@/lib/internal-references';
import { DocumentStatistics } from './document-statistics';
import { ManuscriptPaper } from './manuscript-paper';
import type { NoteDestination } from '@/lib/note-navigation';
import { PersonalNotes } from './personal-notes';
import { QuickNote } from './quick-note';
import { NotesReference } from './notes-reference';
import { addNote, newNote, noteFromTemplate } from '@/lib/personal-notes';
import { PlotBoard } from './plot-board';
import { StudioHome } from './studio-home';
import { WorkDialogs, type WorkConfirm } from './work-actions';
import { DocumentGraph } from './document-graph';
import { DocumentTree } from './document-tree';
import { WorkspaceTemplates, type TemplateDialogRequest } from './workspace-templates';
import { CustomPropertiesForm, CustomPropertyChips } from './custom-properties';
import { DocIcon, WikiIcon } from './studio-icons';
import { ThemeToggle } from './theme-toggle';
import { StudioDialogs } from './studio-dialogs';
import { Login,GoogleAccountControl } from './studio-auth';
import { EditableCombobox } from './editable-combobox';
import { useDrawerFocus } from './use-drawer-focus';
import { SidebarResizer, useSidebarStyle } from './sidebar-resizer';
import { NovelDocument, Work, newDocument, statuses, wikiReferences } from '@/lib/model';
import { countChars } from '@/lib/outline';
import { descendantsOf, childrenOf, insertDocument, moveNavigation, resolveNavigation, siblingDestination } from '@/lib/document-navigation';
import { cloudConfigured, cloud } from '@/lib/cloud';
import { db } from '@/lib/database';
import { APP_PREFERENCES_KEY, parseAppPreferences } from '@/lib/app-preferences';
import { openingDocument, readStudioPosition, readStudioTabs, rememberStudioPosition, rememberStudioTabs } from '@/lib/studio-position';
import { workShelves, workShelfTitle } from '@/lib/work-shelves';
import { Select } from './select';
import { AgentPanel } from './writing-agent';
import { ReferenceExpandButton, ReferenceResizer, useReferencePanelSize } from './reference-panel-size';
import { agentSourceOpenSchema } from '@/lib/writing-agent';

const HOME='home';

const BOARD='board';

const GRAPH='graph';

type Reference='links'|'files'|'notes'|'ai';

const kinds={scene:'원고',wiki:'설정집',memo:'메모와 리서치'} as const;

// Below this width the sidebar floats over the editor and closes after a document opens.
const narrow=()=>window.matchMedia('(max-width: 900px)').matches;

const modal=(detail:string)=>window.dispatchEvent(new CustomEvent('studio-modal',{detail}));

/** Read once on the client's first render, before the workspace loads, so the first painted view is already the right one. */
function studioEntry(){
  const position=readStudioPosition();let home=true;

  try{home=parseAppPreferences(localStorage.getItem(APP_PREFERENCES_KEY)).studioStart==='home';}catch{/* Server render or blocked storage: start on the home. */}

  return {workId:position.workId,docId:position.docs[position.workId]||'',home,tabs:readStudioTabs(position.workId)};
}

export function Studio(){
  const s=useStudio();const [notesOpen,setNotesOpen]=useState(false),[selectedNote,setSelectedNote]=useState(''),[captureId,setCaptureId]=useState(''),[quickNote,setQuickNote]=useState(false);
  const openNotes=useCallback((id='')=>{setSelectedNote(id);setNotesOpen(true);setFocus(false);window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}#notes${id?`/${id}`:''}`);},[]);

  const createNote=useCallback((to?:NoteDestination,template?:string)=>{if(!s.canUse||!s.state||s.conflict)return;

try{const note=template?noteFromTemplate(template):newNote();s.update(state=>addNote(state,note,to));setCaptureId(note.id);openNotes(note.id);}catch(error){alert(error instanceof Error?error.message:'노트를 만들지 못했습니다.');}},[s.canUse,s.state,s.conflict,s.update,openNotes]);

  useEffect(()=>{const read=()=>{const hash=window.location.hash;

if(hash==='#notes'||hash.startsWith('#notes/')){setSelectedNote(hash.slice(7));setNotesOpen(true);}else setNotesOpen(false);};

read();window.addEventListener('hashchange',read);

return()=>window.removeEventListener('hashchange',read);},[]);
  // Browsers reserve Ctrl/Cmd+Shift+N for private windows, so Alt+N (Option+N) is the note key.
  useEffect(()=>{const key=(event:KeyboardEvent)=>{if(event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&event.code==='KeyN'){event.preventDefault();

if(notesOpen)createNote();else if(s.canUse&&!s.conflict)setQuickNote(true);}};

window.addEventListener('keydown',key);

return()=>window.removeEventListener('keydown',key);},[createNote,notesOpen,s.canUse,s.conflict]);
  const [entry]=useState(studioEntry);
  const [workId,setWorkId]=useState(entry.workId);const [current,setCurrent]=useState(entry.home?HOME:entry.docId);const [lastDoc,setLastDoc]=useState(entry.docId);const [tabs,setTabs]=useState<string[]>(entry.tabs.length?entry.tabs:entry.home?[HOME]:[]);
  const [back,setBack]=useState<string[]>([]);const [forward,setForward]=useState<string[]>([]);const [splitId,setSplitId]=useState<string|null>(null);const [splitWidth,setSplitWidth]=useState(50);
  const [focus,setFocus]=useState(false);const [sidebar,setSidebar]=useState(true);const [reference,setReference]=useState<Reference|null>(null);const [properties,setProperties]=useState(false);
  const [referencePreview,setReferencePreview]=useState<InternalReference|null>(null),[referenceSource,setReferenceSource]=useState('');
  useEffect(()=>{setReferencePreview(null);setReferenceSource('');},[current,workId]);
  const [templateRequest,setTemplateRequest]=useState<TemplateDialogRequest|null>(null);const [noteImport,setNoteImport]=useState(false);
  const importFromStudio=useRef(false);
  // Settings opens templates and note import; the notes space answers templates itself while it is shown.
  useEffect(()=>{const listener=(event:Event)=>{if(!(event instanceof CustomEvent))return;

if(event.detail==='template'&&!notesOpen)setTemplateRequest({fromSettings:true});

if(event.detail==='note-import'){importFromStudio.current=!notesOpen;setNoteImport(true);openNotes(selectedNote);}};

window.addEventListener('studio-modal',listener);

return()=>window.removeEventListener('studio-modal',listener);},[notesOpen,openNotes,selectedNote]);
  const [searchJump,setSearchJump]=useState<WorkspaceSearchJump|null>(null);
  const [workMenu,setWorkMenu]=useState(false);const [moreMenu,setMoreMenu]=useState(false);const [phone,setPhone]=useState(false);const [account,setAccount]=useState(false);const [paperId,setPaperId]=useState<string|null>(null);const [workSettings,setWorkSettings]=useState<string|null>(null);const [workConfirm,setWorkConfirm]=useState<WorkConfirm|null>(null);
  const [compact,setCompact]=useState(false);const sidebarRef=useRef<HTMLElement>(null);const sidebarStyle=useSidebarStyle();const referenceRef=useRef<HTMLElement>(null);
  useEffect(()=>{const listener=(event:Event)=>{if(!(event instanceof CustomEvent))return;const parsed=agentSourceOpenSchema.safeParse(event.detail);

    if(!parsed.success)return;const {scope,id}=parsed.data;

    setFocus(false);setReference(null);setSplitId(null);

if(compact)setSidebar(false);

    if(scope.kind==='notes'){openNotes(id);

return;}

    setNotesOpen(false);setWorkId(scope.id);setCurrent(id);setLastDoc(id);setTabs(previous=>[...new Set([...(workId===scope.id?previous:readStudioTabs(scope.id)),id])]);window.history.replaceState(null,'',window.location.pathname+window.location.search);
  };

window.addEventListener('writing-agent-source',listener);

return()=>window.removeEventListener('writing-agent-source',listener);},[openNotes,compact,workId]);
  const closeSidebar=useCallback(()=>setSidebar(false),[]);const closeReference=useCallback(()=>setReference(null),[]);const referenceSize=useReferencePanelSize(!!reference&&!focus);
  useDrawerFocus(!notesOpen&&compact&&sidebar&&!focus&&!s.loading,sidebarRef,closeSidebar,'sidebar-toggle');
  useDrawerFocus(!notesOpen&&compact&&!!reference&&!focus&&!s.loading,referenceRef,closeReference,phone?'more-toggle':'reference-toggle');
  // On phones the tab strip needs the header's room: quick note, account, split and reference move into 더 보기.
  useEffect(()=>{const media=window.matchMedia('(max-width: 620px)'),update=()=>setPhone(media.matches);update();media.addEventListener('change',update);

return()=>media.removeEventListener('change',update);},[]);
  const workMenuRef=useDismiss(workMenu,setWorkMenu);const moreMenuRef=useDismiss(moreMenu,setMoreMenu);

  function openSearch(){openWorkspaceSearch();}

  useEffect(()=>{const media=window.matchMedia('(max-width: 900px)');setCompact(media.matches);

if(media.matches)setSidebar(false);

const resize=()=>{setCompact(media.matches);

if(media.matches)setSidebar(false);};

media.addEventListener('change',resize);

return()=>media.removeEventListener('change',resize);},[]);
  useEffect(()=>{const list=document.querySelector('.tab-list');

if(!list)return;const reveal=()=>list.querySelector('.doc-tab.active')?.scrollIntoView({block:'nearest',inline:'nearest'});const observer=new ResizeObserver(reveal);observer.observe(list);reveal();

return()=>observer.disconnect();},[current,compact,s.loading]);
  // Remember the open work and document on this device for the home's "이어 쓰기" and the "마지막 문서" start.
  useEffect(()=>{const works=s.state?.works;

if(!works)return;const w=works.find(item=>item.id===workId)||works[0];rememberStudioPosition(w.id,openingDocument(w.documents,current,lastDoc).id);},[s.state?.works,workId,current,lastDoc]);
  // Open tabs and their order come back after a reload or when returning to the work; deleted documents drop out.
  useEffect(()=>{const works=s.state?.works;

if(!works)return;const w=works.find(item=>item.id===workId)||works[0];rememberStudioTabs(w.id,tabs.filter(id=>id===HOME||id===BOARD||id===GRAPH||w.documents.some(d=>d.id===id)));},[s.state?.works,workId,tabs]);

  if(s.loading)return <div className="loading-screen"><NotebookPen size={28}/><p>집필실을 여는 중입니다.</p></div>;

  if(!s.canUse)return <Login/>;

  if(!s.state)return <div className="loading-screen"><p role="alert">원고를 불러오지 못했습니다. {s.error}</p><button className="button" onClick={()=>window.location.reload()}>다시 시도</button></div>;
  const work=s.state.works.find(w=>w.id===workId)||s.state.works[0];const docs=work.documents;

  function returnToWork(id?:string,docId?:string){setNotesOpen(false);window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}`);

if(id){setWorkId(id);setCurrent(docId||'');setLastDoc(docId||'');setTabs(readStudioTabs(id));setBack([]);setForward([]);setSplitId(null);setReference(null);}}

  function openSearchResult(hit:WorkspaceSearchHit,jump:WorkspaceSearchJump){
    const target=hit.document;setFocus(false);setReference(null);

    if(target.kind==='note')openNotes(target.targetId);else if(notesOpen)returnToWork(target.workId!,target.targetId);else if(target.workId===work.id)openDoc(target.targetId);else switchWork(target.workId!,target.targetId);

    if(compact)setSidebar(false);setSearchJump(jump);
  }

  const searchDialog=<WorkspaceSearch key="workspace-search" currentWorkId={work.id} onOpen={openSearchResult}/>;

  if(notesOpen)return <TooltipProvider>{searchDialog}<PersonalNotes searchJump={searchJump} onSearchJump={()=>setSearchJump(null)} onSearch={openSearch} activeId={selectedNote} captureId={captureId} importRequested={noteImport} onImportOpened={()=>setNoteImport(false)} onImportBack={()=>{if(importFromStudio.current)returnToWork();modal('settings-return:note-import');}} onSelect={openNotes} onReturn={()=>returnToWork()} onNew={createNote} onOpenWork={returnToWork}/><StudioDialogs key="studio-dialogs" workId={work.id}/></TooltipProvider>;
  const onHome=current===HOME,onBoard=current===BOARD,onGraph=current===GRAPH,onOverview=onHome||onBoard||onGraph;
  const active=openingDocument(docs,onOverview?lastDoc:current,lastDoc);
  const view=onHome?HOME:onGraph?GRAPH:onBoard?BOARD:active.id;
  const openTabs=[...new Set([...(tabs.length?tabs:[view]),view])].filter(id=>id===HOME||id===BOARD||id===GRAPH||docs.some(d=>d.id===id));
  const split=onOverview?undefined:docs.find(d=>d.id===splitId&&d.id!==active.id);
  const scenes=docs.filter(d=>d.kind==='scene');const wiki=docs.filter(d=>d.kind==='wiki');
  const references=new Map(docs.map(d=>[d.id,wikiReferences(d.content)]));const appearances:Record<string,number>={};

for(const ids of references.values())for(const id of ids)appearances[id]=(appearances[id]||0)+1;
  const linked=(references.get(active.id)||[]).map(id=>docs.find(d=>d.id===id)).filter((d):d is NovelDocument=>!!d);const backlinks=docs.filter(d=>d.id!==active.id&&references.get(d.id)?.includes(active.id));
  const navigation=resolveNavigation(work),placement=navigation.nodes.find(n=>n.id===active.id);
  const siblings=placement?childrenOf(navigation,placement.parentId,placement.sectionId).map(n=>n.id):[];const position=siblings.indexOf(active.id);
  const showSidebar=sidebar&&!focus;const readonly=!!s.conflict;const total=scenes.reduce((n,d)=>n+countChars(d),0);

  function previewReference(sourceId:string,ref:InternalReference){setReferenceSource(sourceId);setReferencePreview(ref);setFocus(false);setReference('links');

if(compact)setSidebar(false);}

  function showReferenceConnections(sourceId:string){setReferenceSource(sourceId);setReferencePreview(null);setFocus(false);setReference(value=>value==='links'&&referenceSource===sourceId&&!referencePreview?null:'links');

if(compact)setSidebar(false);}

  function openReferenceTarget(target:ReferenceTarget){if(target.kind==='note')openNotes(target.targetId);else if(target.workId===work.id)openDoc(target.targetId);else if(target.workId)switchWork(target.workId,target.targetId);}

  function show(id:string){setCurrent(id);

if(id!==HOME&&id!==BOARD&&id!==GRAPH)setLastDoc(id);else setReference(null);setTabs(t=>[...new Set([...(t.length?t:[view]),id])]);setProperties(false);

if(narrow())setSidebar(false);}

  function go(id:string){if(id===view)return;setBack(b=>[...b,view].slice(-50));setForward([]);show(id);}

  function goBack(){const previous=back.at(-1);

if(!previous)return;setBack(b=>b.slice(0,-1));setForward(f=>[view,...f]);show(previous);}

  function goForward(){const next=forward[0];

if(!next)return;setForward(f=>f.slice(1));setBack(b=>[...b,view]);show(next);}

  function closeTabs(ids:string[],preferred?:string){const remaining=openTabs.filter(id=>!ids.includes(id));

    if(!remaining.length)return;
    setTabs(remaining);

    if(!remaining.includes(view)){show(preferred&&remaining.includes(preferred)?preferred:remaining.at(-1)!);setTabs(remaining);}}

  function closeTab(id:string){closeTabs([id]);}

  function toggleSplit(){setSplitId(split?null:(wiki.find(d=>d.id!==active.id)||docs.find(d=>d.id!==active.id))?.id||null);}

  function toggleReference(){setFocus(false);setReference(r=>r&&!focus?null:'links');}

  function openDoc(id:string,beside=false){if(beside&&!onOverview){setSplitId(id===active.id?null:id);

return;}

if(id===splitId)setSplitId(active.id);go(id);}

  // A work reopens on the document last open in it on this device. The home tab spans works, so it stays open.
  function switchWork(id:string,docId?:string){const doc=docId??readStudioPosition().docs[id]??'';setWorkId(id);setCurrent(doc);setLastDoc(doc);setTabs(t=>{const saved=readStudioTabs(id);

return t.includes(HOME)&&!saved.includes(HOME)?[HOME,...saved]:saved;});setBack(view===HOME?[HOME]:[]);setForward([]);setSplitId(null);setReference(null);setProperties(false);setWorkMenu(false);

if(narrow())setSidebar(false);}

  function patchDoc(id:string,patch:Partial<NovelDocument>){s.update(state=>({...state,works:state.works.map(w=>w.id===work.id?{...w,documents:w.documents.map(d=>d.id===id?{...d,...patch,updatedAt:new Date().toISOString()}:d)}:w)}));}

  function organizeWork(fn:(latest:Work)=>Work){s.update(state=>({...state,works:state.works.map(w=>w.id===work.id?fn(w):w)}));}

  // The trashed work's tabs belong to it alone; the home tab spans works and stays where it is.
  function leaveWork(id:string){
    if(id!==work.id)return;const next=s.state!.works.find(w=>w.id!==id)!;

    if(onHome){const saved=readStudioTabs(next.id);setWorkId(next.id);setLastDoc(readStudioPosition().docs[next.id]??'');setTabs(saved.includes(HOME)?saved:[HOME,...saved]);setBack([]);setForward([]);setSplitId(null);}
    else switchWork(next.id);
  }

  async function trashDocument(id:string){
    const next=await s.trashDocument(work.id,id);
    setTabs(t=>t.filter(tab=>tab!==id));setBack(t=>t.filter(item=>item!==id));setForward(t=>t.filter(item=>item!==id));

    if(view===id){setCurrent(next);setLastDoc(next);setProperties(false);setReference(null);}
    else if(lastDoc===id)setLastDoc(next);

    if(splitId===id)setSplitId(null);
  }

  async function trashFolder(id:string){
    const removed=descendantsOf(resolveNavigation(work),id);
    const next=await s.trashDocumentFolder(work.id,id);
    setTabs(t=>t.filter(tab=>!removed.has(tab)));setBack(t=>t.filter(item=>!removed.has(item)));setForward(t=>t.filter(item=>!removed.has(item)));

    if(removed.has(view)){setCurrent(next);setLastDoc(next);setProperties(false);setReference(null);}
    else if(removed.has(lastDoc))setLastDoc(next);

    if(splitId&&removed.has(splitId))setSplitId(null);
  }

  // A part is set only when the user explicitly adds a scene to that part in the plot board.
  function createDoc(kind:NovelDocument['kind'],chapter?:string,open=true){
    const d=newDocument(kind,kind==='scene'?'새 문서':kind==='wiki'?'새 설정':'새 메모');

if(kind==='scene')d.chapter=chapter??'';
    organizeWork(w=>{const nav=resolveNavigation(w),neighbor=chapter!==undefined?w.documents.findLast(item=>item.kind===kind&&item.chapter===chapter):w.documents.find(item=>item.id===active.id&&item.kind===kind)||w.documents.findLast(item=>item.kind===kind),node=nav.nodes.find(n=>n.id===neighbor?.id);

return insertDocument(w,d,node?{sectionId:node.sectionId,parentId:node.parentId}:undefined);});

if(open)openDoc(d.id);
  }

  function moveDoc(direction:number){if(readonly)return;organizeWork(w=>{const to=siblingDestination(w,active.id,direction);

return to?moveNavigation(w,active.id,to):w;});}

  async function downloadAsset(id:string){try{const meta=s.state!.assets.find(a=>a.id===id)!;let blob=(await db.assets.get([s.namespace,id]))?.blob;

if(!blob&&cloudConfigured){const result=await cloud().storage.from('private-assets').download(`${s.user}/${id}`);

if(result.error)throw result.error;blob=result.data||undefined;}

if(!blob)throw new Error('첨부를 찾지 못했습니다.');const href=URL.createObjectURL(blob);const a=document.createElement('a');a.href=href;a.download=meta.name;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);}catch(e){alert(e instanceof Error?e.message:'첨부를 열지 못했습니다.');}}

  return <TooltipProvider>{searchDialog}<div className={`studio ${focus?'focus-mode':''}`}>
    {showSidebar&&<div className="sidebar-backdrop" aria-hidden="true" onClick={()=>setSidebar(false)}/>}
    {showSidebar&&<aside className="studio-sidebar" aria-label="작품 탐색" ref={sidebarRef} style={sidebarStyle} role={compact?'dialog':undefined} aria-modal={compact||undefined}>
      <div className="sidebar-close"><IconButton label="작품 탐색 닫기" data-drawer-close onClick={closeSidebar}><X size={17}/></IconButton></div>
      <Link className="studio-brand" href="/"><span aria-hidden="true">◌</span>Orbis Tertius</Link><span className="studio-stripes" aria-hidden="true"/>
      <div className="notes-mode segmented" role="group" aria-label="작업 공간"><button type="button" aria-pressed={true}><NotebookPen size={14}/>집필실</button><button type="button" aria-pressed={false} onClick={()=>openNotes(selectedNote)}><StickyNote size={14}/>노트</button></div>
      <div className="work-switcher" ref={workMenuRef}>
        <button type="button" className="work-card" title="작품 전환" aria-expanded={workMenu} aria-controls="work-menu" onClick={()=>setWorkMenu(v=>!v)}><span className="work-cover" aria-hidden="true">◌</span><span><strong>{work.title}</strong><small>{work.form}, 원고 {scenes.length}, {total.toLocaleString()}자</small></span><ChevronsUpDown size={15}/><span className="work-side" aria-hidden="true">SIDE {String.fromCharCode(65+s.state.works.indexOf(work)%26)}<CassetteTape size={14}/></span><span className="work-tag" aria-hidden="true">ORB-{String(s.state.works.indexOf(work)+1).padStart(2,'0')}</span></button>
        {workMenu&&<div id="work-menu" className="popover-menu work-menu">{workShelves(s.state).map(shelf=>({shelf,items:shelf.workIds.map(id=>s.state!.works.find(w=>w.id===id)).filter((w):w is Work=>!!w)})).filter(group=>group.items.length).map(({shelf,items})=><Fragment key={shelf.id}><div className="work-menu-shelf">{workShelfTitle(shelf)}</div>{items.map(w=><button type="button" key={w.id} aria-current={w.id===work.id||undefined} onClick={()=>switchWork(w.id)}><span>{w.title}</span><small>{w.form}</small></button>)}</Fragment>)}<span className="menu-divider"/><button type="button" onClick={()=>{setWorkMenu(false);modal('new-work');}}><Plus size={15}/>새 작품</button><button type="button" onClick={()=>{setWorkMenu(false);setWorkSettings(work.id);}}><Settings2 size={15}/>작품 정보 편집</button></div>}
      </div>
      <nav className="studio-tools" aria-label="작업 도구">
        <button type="button" className="nav-item" aria-pressed={onHome} onClick={()=>go(HOME)}><House size={16}/><span>집필실 홈</span></button>
        <button type="button" className="nav-item" data-workspace-search-opener onClick={()=>openSearch()}><Search size={16}/><span>전체 검색</span><kbd>Ctrl K</kbd></button>
        <button type="button" className="nav-item" aria-pressed={onBoard} onClick={()=>go(BOARD)}><LayoutGrid size={16}/><span>플롯보드</span></button>
        <button type="button" className="nav-item" aria-pressed={onGraph} onClick={()=>go(GRAPH)}><Network size={16}/><span>문서 그래프</span></button>
        <button type="button" className="nav-item" onClick={()=>modal('trash')}><Trash2 size={16}/><span>휴지통</span><small>{trashRows(s.state!.trash).length}</small></button>
        <button type="button" className="nav-item" data-settings-opener onClick={()=>modal('settings')}><Settings size={16}/><span>설정</span></button>
      </nav>
      <div className="sidebar-scroll">
        <DocumentTree key={s.viewKey(work.id)} work={work} query="" activeId={view} readonly={readonly} onOpen={openDoc} onChange={organizeWork} onRenameDocument={(id,title)=>patchDoc(id,{title})} onTrash={trashDocument} onTrashFolder={trashFolder} onTemplate={setTemplateRequest}/>
      </div>
      <footer className="sidebar-footer"><div><span className={`save-state ${s.error||s.conflict?'is-error':''}`} aria-live="polite">{cloudConfigured?<Cloud size={14}/>:<HardDrive size={14}/>}<span>{s.status}</span></span><Link className="icon-button" href="/library" aria-label="공개 서재" title="공개 서재"><Globe2 size={16}/></Link><ThemeToggle/></div></footer>
    </aside>}
    {showSidebar&&!compact&&<SidebarResizer target={sidebarRef} onCollapse={closeSidebar}/>}
    <main className="studio-panel">
      <div className="panel-tabs">
        <IconButton id="sidebar-toggle" label={showSidebar?'사이드바 닫기':'사이드바 열기'} aria-pressed={showSidebar} onClick={()=>{if(compact)setReference(null);

if(focus){setFocus(false);setSidebar(true);}else setSidebar(v=>!v);}}><PanelLeft size={16}/></IconButton>
        <IconButton label="뒤로" className="icon-button history-button" disabled={!back.length} onClick={goBack}><ChevronLeft size={16}/></IconButton>
        <IconButton label="앞으로" className="icon-button history-button" disabled={!forward.length} onClick={goForward}><ChevronRight size={16}/></IconButton>
        <EditorTabs key={work.id} items={openTabs.map(id=>{const doc=docs.find(doc=>doc.id===id);

return {id,canSplit:doc?!onOverview&&doc.id!==active.id:undefined,title:doc?documentTitle(doc):id===HOME?'집필실 홈':id===GRAPH?'문서 그래프':'플롯보드',icon:doc?<DocIcon doc={doc}/>:id===HOME?<House size={14}/>:id===GRAPH?<Network size={14}/>:<LayoutGrid size={14}/>};})} activeId={view} onSelect={go} onClose={closeTab} onCloseMany={closeTabs} onSplit={id=>openDoc(id,true)} onReorder={setTabs}/>
        <span className="tab-spacer"/>
        <QuickNote open={quickNote} onOpenChange={setQuickNote} disabled={readonly} anchor={phone?moreMenuRef:undefined} onOpenNote={id=>{setCaptureId(id);openNotes(id);}}/>
        {phone?<GoogleAccountControl anchor={moreMenuRef} open={account} onOpenChange={setAccount}/>:<>
          <GoogleAccountControl/>
          <IconButton label="옆에 열기" aria-pressed={!!split} disabled={onOverview} onClick={toggleSplit}><Columns2 size={16}/></IconButton>
          <IconButton id="reference-toggle" label="참고 패널" aria-pressed={!!reference&&!focus} disabled={onOverview} onClick={toggleReference}><PanelRight size={16}/></IconButton>
        </>}
        <div className="menu-anchor" ref={moreMenuRef}><IconButton id="more-toggle" label="더 보기" aria-expanded={moreMenu} aria-controls="more-menu" onClick={()=>setMoreMenu(v=>!v)}><MoreHorizontal size={16}/></IconButton>
          {moreMenu&&<div id="more-menu" className="popover-menu more-menu">
            {phone&&<>
              <button type="button" disabled={readonly} onClick={()=>{setMoreMenu(false);setQuickNote(true);}}><StickyNote size={15}/>빠른 메모</button>
              {cloudConfigured&&s.user&&<button type="button" onClick={()=>{setMoreMenu(false);setAccount(true);}}><User size={15}/>로그인 계정</button>}
              <button type="button" aria-pressed={!!split} disabled={onOverview} onClick={()=>{setMoreMenu(false);toggleSplit();}}><Columns2 size={15}/>{split?'옆 창 닫기':'옆에 열기'}</button>
              <button type="button" aria-pressed={!!reference&&!focus} disabled={onOverview} onClick={()=>{setMoreMenu(false);toggleReference();}}><PanelRight size={15}/>{reference&&!focus?'참고 패널 닫기':'참고 패널'}</button>
              <span className="menu-divider"/>
            </>}
            <button type="button" aria-pressed={focus} onClick={()=>{setMoreMenu(false);setFocus(v=>!v);}}><Maximize2 size={15}/>{focus?'집중 모드 끝내기':'집중 모드'}</button>
            <button type="button" disabled={onOverview} onClick={()=>{setMoreMenu(false);setPaperId(active.id);}}><Grid3x3 size={15}/>원고지 보기</button>
            <button type="button" disabled={readonly||onOverview||position<=0} onClick={()=>moveDoc(-1)}><ArrowUp size={15}/>문서 위로 옮기기</button>
            <button type="button" disabled={readonly||onOverview||position>=siblings.length-1} onClick={()=>moveDoc(1)}><ArrowDown size={15}/>문서 아래로 옮기기</button>
            <button type="button" onClick={()=>{setMoreMenu(false);void s.snapshot(`${documentTitle(active)} 수동 저장`).catch(e=>alert(e.message));}}><Save size={15}/>복구 지점 만들기</button>
            <span className="menu-divider"/>
            <button type="button" onClick={()=>{setMoreMenu(false);setWorkSettings(work.id);}}><Settings2 size={15}/>작품 정보 편집</button>
            <button type="button" onClick={()=>{setMoreMenu(false);modal('new-work');}}><Plus size={15}/>새 작품</button>
          </div>}
        </div>
        <button type="button" className="primary publish-button" onClick={()=>modal('publish')}><Send size={14}/>게시 준비</button>
      </div>
      {s.error&&<button type="button" className="studio-error" title="닫기" onClick={s.clearError}><span>{s.error}</span><X size={14}/></button>}
      {onHome?<StudioHome state={s.state} resume={{work,doc:active}} currentWorkId={work.id} readonly={readonly} onOpen={(workId,docId)=>workId===work.id?openDoc(docId):switchWork(workId,docId)} onOpenWork={id=>id===work.id?go(active.id):switchWork(id)} onNewWork={shelfId=>modal(shelfId?`new-work:${shelfId}`:'new-work')} onEditWork={setWorkSettings} onConfirmWork={setWorkConfirm}/>
      :onGraph?<DocumentGraph key={work.id} documents={docs} initialDocumentId={active.id} onOpen={id=>openDoc(id)}/>
      :onBoard?<PlotBoard documents={docs} onOpen={id=>openDoc(id)} onCreate={chapter=>createDoc('scene',chapter,false)}/>
      :<div className="editor-row"><div className={`editor-panes ${split?'is-split':''} ${referenceSize.expanded?'is-covered':''}`} style={/* SAFETY: React forwards CSS custom properties whose values here are strings or numbers. */ {'--split-percent':`${splitWidth}%`} as React.CSSProperties}>
        <RichEditor searchJump={searchJump} onSearchJump={()=>setSearchJump(null)} key={s.viewKey(active.id)} doc={active} references={{onPreview:ref=>previewReference(active.id,ref),onConnections:()=>showReferenceConnections(active.id),open:reference==='links'}} onChange={content=>patchDoc(active.id,{content})} wiki={wiki} onWikiClick={id=>openDoc(id,true)} readonly={readonly} aiTools={{scope:{workId:work.id,docId:active.id},onContinue:()=>{setFocus(false);setReference('ai');}}} appearances={appearances}
          heading={<DocHead doc={active} wiki={wiki} linked={linked.length} backlinks={backlinks.length} attachments={active.assetIds.length} readonly={readonly} open={properties} onToggle={()=>setProperties(v=>!v)} onPatch={patch=>patchDoc(active.id,patch)} onOpenBeside={id=>openDoc(id,true)} onReference={value=>{setReferencePreview(null);setReferenceSource(active.id);setReference(value);}}/>}
          renderToolbarEnd={selection=><><DocumentStatistics doc={active} work={work} selection={selection} onPaper={()=>setPaperId(active.id)}/>{!showSidebar&&<span className="toolbar-status">{s.status}</span>}<span className="toolbar-divider"/><button type="button" className="toolbar-text-button" aria-pressed={reference==='ai'&&!focus} onClick={()=>{setFocus(false);setReference(r=>r==='ai'&&!focus?null:'ai');}}><Sparkles size={15}/>AI 대화</button></>}/>
        {split&&<><div className="split-divider resize-handle" role="separator" aria-label="분할 편집 폭" aria-orientation="vertical" aria-valuenow={splitWidth} aria-valuemin={30} aria-valuemax={70} tabIndex={0} onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e=>{if(e.buttons){const rect=e.currentTarget.parentElement!.getBoundingClientRect();setSplitWidth(Math.max(30,Math.min(70,(e.clientX-rect.left)/rect.width*100)));}}} onKeyDown={e=>{if(e.key==='ArrowLeft')setSplitWidth(v=>Math.max(30,v-2));

if(e.key==='ArrowRight')setSplitWidth(v=>Math.min(70,v+2));}}/><div className="split-pane"><div className="split-heading"><span>참고: {documentTitle(split)}</span><IconButton label="분할 닫기" onClick={()=>setSplitId(null)}><X size={15}/></IconButton></div><RichEditor key={s.viewKey(split.id)} doc={split} references={{onPreview:ref=>previewReference(split.id,ref),onConnections:()=>showReferenceConnections(split.id),open:reference==='links'}} onChange={content=>patchDoc(split.id,{content})} wiki={wiki} onWikiClick={id=>openDoc(id,true)} readonly={readonly} aiTools={{scope:{workId:work.id,docId:split.id},onContinue:()=>{openDoc(split.id);setSplitId(active.id);setFocus(false);setReference('ai');}}} renderToolbarEnd={selection=><DocumentStatistics doc={split} work={work} selection={selection} onPaper={()=>setPaperId(split.id)}/>} appearances={appearances}/></div></>}
      </div>
      {reference&&!focus&&<><div className="reference-backdrop" aria-hidden="true" onClick={closeReference}/><aside ref={referenceRef} className={`reference-panel ${reference==='ai'?'is-chat':''} ${referenceSize.expanded?'is-expanded':''}`} style={referenceSize.style} aria-label="참고 패널" role={compact?'dialog':undefined} aria-modal={compact||undefined}>{!compact&&!referenceSize.expanded&&<ReferenceResizer target={referenceRef}/>}<div className="reference-tabs" role="tablist" aria-label="참고 자료">{(['links','files','notes','ai'] as const).map(p=><button type="button" role="tab" key={p} aria-selected={reference===p} onClick={()=>setReference(p)}>{p==='links'?'연결':p==='files'?'첨부':p==='notes'?'노트':'AI 대화'}</button>)}<ReferenceExpandButton expanded={referenceSize.expanded} onToggle={referenceSize.toggle}/><IconButton label="참고 패널 닫기" data-drawer-close onClick={closeReference}><X size={15}/></IconButton></div><div className="reference-content">
        {reference==='links'?<><InternalReferencePanel sourceId={referenceSource||active.id} preview={referencePreview} onPreview={setReferencePreview} onOpen={openReferenceTarget} showEmpty={!!referenceSource&&referenceSource!==active.id||!linked.length&&!backlinks.length}/>{!referencePreview&&(!referenceSource||referenceSource===active.id)&&(linked.length>0||backlinks.length>0)&&<><h3>연결된 설정</h3>{linked.length?linked.map(d=><button type="button" className="reference-card" key={d.id} onClick={()=>openDoc(d.id,true)}><WikiIcon category={d.category}/><span><strong>{documentTitle(d)}</strong><small>{d.category||'설정'}, 옆에서 열기</small></span></button>):<p className="muted">본문에 연결한 설정이 없습니다.</p>}<h3>이 문서를 참조하는 문서</h3>{backlinks.length?backlinks.map(d=><button type="button" className="reference-card" key={d.id} onClick={()=>openDoc(d.id)}><DocIcon doc={d}/><span><strong>{documentTitle(d)}</strong><small>{kinds[d.kind]}</small></span></button>):<p className="muted">아직 참조가 없습니다.</p>}</>}</>
        :reference==='notes'?<NotesReference workId={work.id} readonly={readonly} onOpenNote={id=>{setCaptureId('');openNotes(id);}}/>
        :reference==='files'?<><h3>첨부 자료</h3>{active.assetIds.length?<div className="asset-list">{active.assetIds.map(id=><button type="button" key={id} onClick={()=>void downloadAsset(id)}><Paperclip size={14}/>{s.state!.assets.find(a=>a.id===id)?.name}</button>)}</div>:<p className="muted">이 문서에 첨부한 이미지가 없습니다.</p>}<label className="asset-upload">이미지 첨부<input aria-label="이미지 첨부" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];

if(file)void s.addAsset(work.id,active.id,file).catch(error=>alert(error.message));e.target.value='';}}/></label></>
        :<AgentPanel key={`${s.namespace}-${work.id}`} scope={{kind:'work',id:work.id}} docId={active.id} title={documentTitle(active)} legacy={work.aiConversations?.find(c=>c.docId===active.id)?.messages||[]} onOpen={id=>{if(!work.documents.some(d=>d.id===id))return false;openDoc(id,true);

return true;}}/>}
      </div></aside></>}
      </div>}
    </main>
    {templateRequest&&<WorkspaceTemplates key={work.id} source={{scope:'work',workId:work.id}} request={templateRequest} onClose={()=>setTemplateRequest(null)} onBack={templateRequest.fromSettings?()=>{setTemplateRequest(null);modal('settings-return:template');}:undefined} onReturnFocus={templateRequest.fromSettings?()=>document.querySelector<HTMLElement>('[data-settings-opener]')?.focus():undefined} onCreated={id=>openDoc(id)}/>}
    <ManuscriptPaper doc={docs.find(d=>d.id===paperId)||null} onClose={()=>setPaperId(null)}/>
    <WorkDialogs state={s.state} settingsId={workSettings} confirm={workConfirm} readonly={readonly} onSettings={setWorkSettings} onConfirm={setWorkConfirm} onTrashed={leaveWork}/>
  </div><StudioDialogs key="studio-dialogs" workId={work.id}/></TooltipProvider>;
}

/** Empty titles are stored as-is; Enter moves into the manuscript. */
function TitleInput({value,disabled,onCommit}:{value:string;disabled:boolean;onCommit:(title:string)=>void}){
  return <input className="doc-title" aria-label="문서 제목" placeholder="제목 없음" maxLength={300} value={value} disabled={disabled} onChange={e=>onCommit(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.closest('.editor-scroll')?.querySelector<HTMLElement>('.manuscript')?.focus();}}}/>;
}

/** Title, property chips and the property form above the manuscript. */
/** Studio search also finds personal notes, so an idea can be found without switching spaces. */
function DocHead({doc,wiki,linked,backlinks,attachments,readonly,open,onToggle,onPatch,onOpenBeside,onReference}:{doc:NovelDocument;wiki:NovelDocument[];linked:number;backlinks:number;attachments:number;readonly:boolean;open:boolean;onToggle:()=>void;onPatch:(patch:Partial<NovelDocument>)=>void;onOpenBeside:(id:string)=>void;onReference:(panel:Reference)=>void}){
  const person=doc.pov.trim()?wiki.find(w=>w.title.trim()===doc.pov.trim()):undefined;const shared=doc.isPublic&&!!doc.publicSummary.trim();

  return <div className="doc-head">
    <span className="doc-kicker">{doc.kind==='scene'?doc.chapter||'부 미지정':doc.kind==='wiki'?doc.category||'설정':kinds.memo}</span>
    <TitleInput key={doc.id} value={doc.title} disabled={readonly} onCommit={title=>onPatch({title})}/>
    <div className="doc-chips">
      <label className="chip chip-status"><i className={`status-dot ${doc.status}`} aria-hidden="true"/><Select aria-label="진행 상태" value={doc.status} disabled={readonly} onChange={value=>onPatch({status:documentSchema.shape.status.parse(value)})}>{Object.entries(statuses).map(([v,l])=><option key={v} value={v}>{l}</option>)}</Select></label>
      {doc.kind==='scene'&&doc.pov.trim()&&(person?<button type="button" className="chip soft" title={person.title} onClick={()=>onOpenBeside(person.id)}><User size={13}/>{doc.pov} 시점</button>:<button type="button" className="chip" onClick={onToggle}><User size={13}/>{doc.pov} 시점</button>)}
      {doc.kind==='scene'&&doc.storyTime.trim()&&<button type="button" className="chip" onClick={onToggle}><Clock3 size={13}/>{doc.storyTime}</button>}
      {doc.kind==='wiki'&&<button type="button" className="chip" onClick={onToggle}>{shared?<Globe2 size={13}/>:<Lock size={13}/>}{shared?'독자 공개':doc.isPublic?'공개 설명 없음':'비공개'}</button>}
      {linked>0&&<button type="button" className="chip" onClick={()=>onReference('links')}><Link2 size={13}/>설정 {linked}</button>}
      {doc.kind==='wiki'&&<button type="button" className="chip" onClick={()=>onReference('links')}><FileText size={13}/>등장 {backlinks}곳</button>}
      {attachments>0&&<button type="button" className="chip" onClick={()=>onReference('files')}><Paperclip size={13}/>첨부 {attachments}</button>}
      <CustomPropertyChips properties={doc.customProperties} onOpen={()=>{if(!open)onToggle();}}/>
      <button type="button" className="chip ghost" aria-expanded={open} aria-controls="doc-properties" onClick={onToggle}>{open?<X size={13}/>:<SlidersHorizontal size={13}/>}속성</button>
    </div>
    {open&&<div className="doc-props" id="doc-properties">{doc.kind==='scene'?<>
      <label>부와 장 (발행 구분)<input value={doc.chapter} disabled={readonly} placeholder="선택 사항" onChange={e=>onPatch({chapter:e.target.value})}/></label>
      <EditableCombobox label="시점 인물" value={doc.pov} options={wiki.filter(w=>w.category.trim()==='인물').map(w=>w.title)} disabled={readonly} onChange={pov=>onPatch({pov})}/>
      <label>작중 시간<input value={doc.storyTime} disabled={readonly} placeholder="예: 귀환일, 08:40" onChange={e=>onPatch({storyTime:e.target.value})}/></label>
      <label className="wide">문서 요약<textarea rows={3} value={doc.summary} disabled={readonly} onChange={e=>onPatch({summary:e.target.value})}/></label>
    </>:doc.kind==='wiki'?<>
      <EditableCombobox label="분류" value={doc.category} options={wiki.map(w=>w.category)} disabled={readonly} onChange={category=>onPatch({category})}/>
      <label className="check-label"><input type="checkbox" checked={doc.isPublic} disabled={readonly} onChange={e=>onPatch({isPublic:e.target.checked})}/>독자용 설명 공개</label>
      <label className="wide">독자용 설명<textarea rows={4} value={doc.publicSummary} disabled={readonly} onChange={e=>onPatch({publicSummary:e.target.value})}/></label>
      <p className="field-help wide">설명만 공개</p>
    </>:null}<CustomPropertiesForm properties={doc.customProperties} disabled={readonly} onChange={customProperties=>onPatch({customProperties})}/></div>}
    {doc.kind==='scene'&&!open&&doc.summary.trim()&&<p className="doc-summary">요약: {doc.summary}</p>}
    <div className="doc-divider"/>
  </div>;
}
