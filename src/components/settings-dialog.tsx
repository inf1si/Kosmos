'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Archive, ArrowLeftRight, BookOpen, Download, Files, FileUp, Keyboard, LayoutGrid, Palette, RotateCcw, Sparkles, StickyNote, Trash2, Type, Upload, User } from 'lucide-react';
import { AuthorProfilePanel } from './author-profile-panel';
import { Modal } from './primitives';
import { useStudio } from './studio-provider';
import { AISettingsPanel } from './ai-settings-dialog';
import { useAIConnection } from './use-ai-connection';
import { useAppPreferences, useStoredChoice } from './use-app-preferences';
import { useEditorPreferences } from './use-editor-preferences';
import { paletteIcons, paletteOptions, useSitePalette, useSiteTheme, useThemeMode, type ThemeMode } from './theme-toggle';
import { DEFAULT_PALETTE, type SitePalette } from '@/lib/theme';
import { manuscriptFontVariables } from './manuscript-fonts';
import { checkpointIntervals, lineHeights, manuscriptLayoutStyle, manuscriptWidths, NOTES_HOME_VIEW_KEY, NOTES_LIST_VIEW_KEY, notesHomeViews, notesListViews, paragraphGaps, paragraphIndents } from '@/lib/app-preferences';
import { defaultEditorPreferences, fontSizes, manuscriptFonts } from '@/lib/editor-preferences';
import { countMetrics } from '@/lib/text-statistics';
import { Select } from './select';
import { useLocaleChoice } from './locale-provider';
import { LOCALES, localeNames, type Locale } from '@/lib/i18n';
import { exportAgentData,importAgentData } from './writing-agent';

export type SettingsSection='display'|'manuscript'|'tools'|'notes'|'ai'|'data'|'keys'|'profile';

export const sections:{id:SettingsSection;label:string;icon:typeof Palette}[]=[
  {id:'display',label:'화면',icon:Palette},
  {id:'manuscript',label:'원고 표시',icon:Type},
  {id:'tools',label:'집필 도구',icon:LayoutGrid},
  {id:'notes',label:'노트',icon:StickyNote},
  {id:'ai',label:'AI',icon:Sparkles},
  {id:'data',label:'저장과 백업',icon:Archive},
  {id:'keys',label:'단축키',icon:Keyboard},
  {id:'profile',label:'자기소개',icon:User},
];

const modal=(detail:string)=>window.dispatchEvent(new CustomEvent('studio-modal',{detail}));

/** One labelled setting: name and default on the left, the control on the right. */
function Row({label,children,wide=false}:{label:string;children:ReactNode;wide?:boolean}){
  return <div className={`settings-row${wide?' wide':''}`}><div className="settings-row-label"><span>{label}</span></div><div className="settings-row-control">{children}</div></div>;
}

function Choice<T extends string|number|boolean>({label,value,options,onChange}:{label:string;value:T;options:readonly (readonly [T,string])[];onChange:(value:T)=>void}){
  return <div className="segmented" role="group" aria-label={label}>{options.map(([v,name])=><button type="button" key={String(v)} aria-pressed={value===v} onClick={()=>onChange(v)}>{name}</button>)}</div>;
}

function Head({onReset}:{onReset:()=>void}){
  return <div className="settings-head"><button type="button" className="button" onClick={onReset}><RotateCcw size={13}/>기본값으로</button></div>;
}

/** Colour families as cards: each sample carries its own data-palette, so it shows that family's paper, title face and two accents in the current brightness. */
function PaletteChoice({value,onChange}:{value:SitePalette;onChange:(value:SitePalette)=>void}){
  const [theme]=useSiteTheme();

  return <div className="segmented palette-grid" role="group" aria-label="색 계열">{paletteOptions.map(p=><button type="button" key={p.id} aria-pressed={value===p.id} onClick={()=>onChange(p.id)}>
    <span className="palette-sample" data-palette={p.id} data-theme={theme} aria-hidden="true"><span className="palette-sample-title">가</span><span className="palette-sample-dot"/><span className="palette-sample-dot link"/></span>
    <span className="palette-name">{paletteIcons[p.id]}<span>{p.name}</span></span>
  </button>)}</div>;
}

const onOff=[[true,'켬'],[false,'끔']] as const;

function DisplaySection(){
  const [palette,setPalette]=useSitePalette();const [mode,setMode]=useThemeMode();const [locale,setLocale]=useLocaleChoice();

  return <><Head onReset={()=>{setPalette(DEFAULT_PALETTE);setMode('system');setLocale('ko');}}/>
    <Row label="색 계열" wide><PaletteChoice value={palette} onChange={setPalette}/></Row>
    <Row label="밝기"><Choice<ThemeMode> label="밝기" value={mode} options={[['system','기기 설정'],['light','라이트'],['dark','다크']]} onChange={setMode}/></Row>
    <Row label="언어"><Choice<Locale> label="언어" value={locale} options={LOCALES.map(id=>[id,localeNames[id]] as const)} onChange={setLocale}/></Row>
  </>;
}

function ManuscriptSection(){
  const [editor,setEditor]=useEditorPreferences();const [app,update,reset]=useAppPreferences();
  const font=manuscriptFonts.find(f=>f.id===editor.font)!;const sizes=fontSizes.includes(editor.size)?fontSizes:[...fontSizes,editor.size].sort((a,b)=>a-b);

  return <><Head onReset={()=>{setEditor({font:defaultEditorPreferences.font,size:defaultEditorPreferences.size});reset(['lineHeight','paragraphIndent','paragraphGap','manuscriptWidth']);}}/>
    <Row label="글꼴"><Select aria-label="본문 글꼴" value={editor.font} onChange={value=>setEditor({font:value})}>{manuscriptFonts.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</Select></Row>
    <Row label="글자 크기"><Select aria-label="본문 글자 크기" value={editor.size} onChange={value=>setEditor({size:Number(value)})}>{sizes.map(n=><option key={n} value={n}>{n}px</option>)}</Select></Row>
    <Row label="줄간격"><Choice label="줄간격" value={app.lineHeight} options={lineHeights.map(n=>[n,String(n)] as const)} onChange={lineHeight=>update({lineHeight})}/></Row>
    <Row label="문단 첫 줄 들여쓰기"><Choice label="문단 첫 줄 들여쓰기" value={app.paragraphIndent} options={paragraphIndents.map(n=>[n,n?`${n}글자`:'없음'] as const)} onChange={paragraphIndent=>update({paragraphIndent})}/></Row>
    <Row label="문단 간격"><Choice label="문단 간격" value={app.paragraphGap} options={paragraphGaps.map(n=>[n,n?`${n}줄`:'없음'] as const)} onChange={paragraphGap=>update({paragraphGap})}/></Row>
    <Row label="본문 폭"><Choice label="본문 폭" value={app.manuscriptWidth} options={manuscriptWidths.map(n=>[n,`${n}px`] as const)} onChange={manuscriptWidth=>update({manuscriptWidth})}/></Row>
    <div className={`settings-preview ${manuscriptFontVariables}`} aria-label="원고 표시 미리보기" role="img"><div className="manuscript" style={{...manuscriptLayoutStyle(app),fontFamily:font.family,fontSize:`${editor.size}px`}}><p>다람쥐 헌 쳇바퀴에 타고파.</p><p>첫 문단 다음에는 이렇게 새 문단이 이어집니다.</p></div></div>
  </>;
}

function ToolsSection(){
  const [editor,setEditor]=useEditorPreferences();const [app,update,reset]=useAppPreferences();

  return <><Head onReset={()=>{setEditor({countMetric:defaultEditorPreferences.countMetric});reset(['studioStart','plotBoardMode','graphScope','graphDepth','graphIncludePov']);}}/>
    <Row label="집필실 첫 화면"><Choice label="집필실 첫 화면" value={app.studioStart} options={[['home','집필실 홈'],['last','마지막 문서']]} onChange={studioStart=>update({studioStart})}/></Row>
    <Row label="글자 수 기준"><Select aria-label="글자 수 기준" value={editor.countMetric} onChange={value=>{const metric=countMetrics.find(m=>m.id===value);

if(metric)setEditor({countMetric:metric.id});}}>{countMetrics.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</Select></Row>
    <h3>플롯보드</h3>
    <Row label="첫 보기"><Choice label="플롯보드 첫 보기" value={app.plotBoardMode} options={[['part','부와 장'],['status','진행 상태'],['time','작중 시간']]} onChange={plotBoardMode=>update({plotBoardMode})}/></Row>
    <h3>문서 그래프</h3>
    <Row label="첫 범위"><Choice label="문서 그래프 첫 범위" value={app.graphScope} options={[['all','전체'],['local','주변 연결']]} onChange={graphScope=>update({graphScope})}/></Row>
    <Row label="주변 연결 단계"><Choice label="주변 연결 단계" value={app.graphDepth} options={[[1,'1단계'],[2,'2단계'],[3,'3단계']]} onChange={graphDepth=>update({graphDepth})}/></Row>
    <Row label="시점 인물 연결선"><Choice label="시점 인물 연결선" value={app.graphIncludePov} options={onOff} onChange={graphIncludePov=>update({graphIncludePov})}/></Row>
  </>;
}

function NotesSection(){
  const [home,setHome]=useStoredChoice(NOTES_HOME_VIEW_KEY,notesHomeViews,'home');const [list,setList]=useStoredChoice(NOTES_LIST_VIEW_KEY,notesListViews,'tree');

  return <><Head onReset={()=>{setHome('home');setList('tree');}}/>
    <Row label="노트 홈 보기"><Choice label="노트 홈 보기" value={home} options={[['home','최근'],['board','보드']]} onChange={setHome}/></Row>
    <Row label="노트 목록"><Choice label="노트 목록" value={list} options={[['tree','폴더'],['list','최근 수정순']]} onChange={setList}/></Row>
  </>;
}

function AISection(){
  const {providers,provider,storageAvailable,refreshProviders}=useAIConnection();

  return <>
    <AISettingsPanel providers={providers} providerId={provider} storageAvailable={storageAvailable} onRefresh={refreshProviders}/>
  </>;
}

function DataSection(){
  const [app,update,reset]=useAppPreferences(),studio=useStudio(),readonly=!!studio.conflict;
  const [exporting,setExporting]=useState(false),[exportError,setExportError]=useState(''),[imported,setImported]=useState(''),agentFile=useRef<HTMLInputElement>(null);
  const exportAgent=()=>{setExporting(true);setExportError('');setImported('');void exportAgentData(studio.user).catch(e=>setExportError(e instanceof Error?e.message:'AI 자료를 내보내지 못했습니다.')).finally(()=>setExporting(false));};

  const importAgent=(file:File|undefined)=>{if(!file)return;setExporting(true);setExportError('');setImported('');
    void importAgentData(studio.user,file).then(n=>setImported(`대화 ${n.sessions}개, 실행 ${n.runs}개, 기억 ${n.memories}개${n.wiki?`, 위키 ${n.wiki}개`:''}를 가져왔습니다.${n.skipped?` 이미 있거나 읽지 못한 ${n.skipped}개는 건너뛰었습니다.`:''}`)).catch(e=>setExportError(e instanceof Error?e.message:'AI 자료를 가져오지 못했습니다.')).finally(()=>{setExporting(false);

if(agentFile.current)agentFile.current.value='';});};

  return <><Head onReset={()=>reset(['checkpointMinutes'])}/>
    <Row label="자동 복구 지점"><Select aria-label="자동 복구 지점 간격" value={app.checkpointMinutes} onChange={value=>{const minutes=checkpointIntervals.find(n=>n===Number(value));

if(minutes)update({checkpointMinutes:minutes});}}>{checkpointIntervals.map(n=><option key={n} value={n}>{n}분마다</option>)}</Select></Row>
    <div className="settings-links"><button type="button" className="button" data-settings-child="backup" onClick={()=>modal('backup')}><Archive size={14}/>백업과 복구</button><button type="button" className="button" data-settings-child="interchange" onClick={()=>modal('interchange')}><ArrowLeftRight size={14}/>가져오기와 내보내기</button><button type="button" className="button" data-settings-child="book" onClick={()=>modal('book')}><BookOpen size={14}/>책으로 내보내기</button><button type="button" className="button" disabled={readonly} data-settings-child="note-import" onClick={()=>modal('note-import')}><FileUp size={14}/>노트 가져오기</button><button type="button" className="button" disabled={readonly} data-settings-child="template" onClick={()=>modal('template')}><Files size={14}/>템플릿</button><button type="button" className="button" data-settings-child="trash" onClick={()=>modal('trash')}><Trash2 size={14}/>휴지통</button>{studio.user&&<><button type="button" className="button" disabled={exporting} onClick={exportAgent}><Download size={14}/>AI 자료 내보내기</button><button type="button" className="button" disabled={exporting} onClick={()=>agentFile.current?.click()}><Upload size={14}/>AI 자료 가져오기</button><input ref={agentFile} type="file" accept="application/json,.json" hidden aria-label="AI 자료 파일" onChange={event=>importAgent(event.target.files?.[0])}/></>}</div>
    {exportError&&<p role="alert" className="ai-settings-error">{exportError}</p>}{imported&&<p role="status" className="ai-settings-notice">{imported}</p>}
  </>;
}

const shortcuts:[string,string][]=[
  ['전체 검색','Ctrl/⌘ K'],
  ['빠른 메모 (노트 공간에서는 새 노트)','Alt/Option N'],
  ['빠른 메모를 수집함에 넣기','Ctrl/⌘ Enter'],
  ['AI 질문 (선택 글 또는 현재 문단)','Alt/Option Enter'],
  ['입력 메뉴 (제목, 목록, AI, 내 스킬)','/'],
  ['찾기와 바꾸기','Ctrl/⌘ F, H'],
  ['설정 링크나 노트 링크를 옆에 열기','Ctrl 클릭'],
  ['메뉴나 팝오버 닫기','Esc'],
];

function KeysSection(){
  return <>
    <dl className="settings-keys">{shortcuts.map(([what,keys])=><div key={what}><dt>{what}</dt><dd><kbd>{keys}</kbd></dd></div>)}</dl>
  </>;
}

/** App-wide settings in one place. The body mounts only while open, so the AI section asks for providers only when shown. */
export function SettingsDialog({open,section='display',onClose,onReturnFocus,returnTo}:{open:boolean;section?:SettingsSection;onClose:()=>void;onReturnFocus?:()=>void;returnTo?:string}){
  return <Modal open={open} onClose={onClose} onReturnFocus={onReturnFocus} title="설정" wide className="settings-modal"><SettingsBody initial={section} returnTo={returnTo}/></Modal>;
}

function SettingsBody({initial,returnTo}:{initial:SettingsSection;returnTo?:string}){
  const [section,setSection]=useState<SettingsSection>(initial);const nav=useRef<HTMLElement>(null);
  // The narrow layout scrolls the section list sideways; keep the chosen one in view.
  useEffect(()=>{nav.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});},[section]);
  useEffect(()=>{if(returnTo)nav.current?.parentElement?.querySelectorAll<HTMLButtonElement>('.settings-links button').forEach(button=>{if(button.dataset.settingsChild===returnTo)button.focus();});},[returnTo]);
  const body={display:<DisplaySection/>,manuscript:<ManuscriptSection/>,tools:<ToolsSection/>,notes:<NotesSection/>,ai:<AISection/>,data:<DataSection/>,keys:<KeysSection/>,profile:<AuthorProfilePanel/>}[section];

  return <div className="settings-layout">
    <nav className="settings-nav" aria-label="설정 구역" ref={nav}>{sections.map(({id,label,icon:Icon})=><button type="button" key={id} className="nav-item" aria-pressed={section===id} onClick={()=>setSection(id)}><Icon size={16}/><span>{label}</span></button>)}</nav>
    <div className="settings-body" key={section}>{body}</div>
  </div>;
}
