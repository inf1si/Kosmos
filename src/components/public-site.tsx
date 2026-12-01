'use client';

import { z } from 'zod';
import { useEffect, useState, type ReactNode, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, List, Settings2, X, Link2 } from 'lucide-react';
import { Publication, RichNode, footnotes, plainText } from '@/lib/model';
import { db } from '@/lib/database';
import { seedWorkspace } from '@/lib/seed';
import { paragraphStyle,cellSpan,tableColumns,inlineFontSize,listStyleType } from '@/lib/manuscript-format';
import { THEME_KEY, preferredPalette } from '@/lib/theme';
import { Popover, type PopoverAnchor } from './primitives';
import { ThemeControls, paletteName, paletteOptions, useSitePalette, useSiteTheme } from './theme-toggle';
import { useTranslator } from './locale-provider';
import { fontNamesEn } from '@/lib/i18n/messages';
import type { Translator } from '@/lib/i18n';
import { manuscriptFonts, fontSizes, validFontSize } from '@/lib/editor-preferences';
import { LIBRARY_SORT_KEY, librarySort, librarySorts as librarySortLabels, previewPublications, sortPublications, type LibrarySort } from '@/lib/library-order';
import { Select } from './select';
import { useRecordView } from './use-record-view';
import {bookDownloadSchema,type BookDownload} from '@/lib/book-downloads';
import {BookDownloadMenu} from './book-download-menu';

function usePublicData(initial:Publication[],localPreview:boolean,initialAuthor=''){
  const [data,setData]=useState(initial);const [loading,setLoading]=useState(localPreview);const [author,setAuthor]=useState(initialAuthor);
  const [downloads,setDownloads]=useState<BookDownload[]>([]);
  useEffect(()=>{
    if(localPreview)return;
    const controller=new AbortController();
    void fetch('/api/books',{cache:'no-store',signal:controller.signal}).then(async response=>{
      if(!response.ok)return;
      const parsed=z.array(bookDownloadSchema).safeParse(await response.json());

      if(parsed.success)setDownloads(parsed.data);
    }).catch(()=>{});

    return()=>controller.abort();
  },[localPreview]);
  useEffect(()=>{if(!localPreview)return;void db.workspaces.get('preview').then(row=>{const state=row?.data||seedWorkspace();setData(previewPublications(state));setAuthor(state.authorProfile?.name.trim()||'');}).finally(()=>setLoading(false));},[localPreview]);

return{data,loading,author,downloads};
}

/** The author's copyright line, dated from the earliest to the latest publication shown on the page. */
function copyrightNotice(author:string,dates:string[]){
  if(!author)return '';

  const years=dates.flatMap(date=>{const year=new Date(date).getFullYear();

    return Number.isFinite(year)?[year]:[];});

  const first=years.length?Math.min(...years):new Date().getFullYear(),last=years.length?Math.max(...years):first;

  return `© ${first===last?first:`${first}–${last}`} ${author}. All rights reserved.`;
}

/** A document's title, or the shown language's word for an untitled one. */
const titleOf=(doc:{title:string},t:Translator['t'])=>doc.title.trim()||t('untitled');

const libraryLocationKey='kosmos-library-location';

const libraryLocationSchema=z.object({workId:z.string().uuid(),sort:z.string(),offset:z.number().finite(),restore:z.boolean()});

function libraryLocation(){
  try{const result=libraryLocationSchema.safeParse(JSON.parse(sessionStorage.getItem(libraryLocationKey)||'null'));

return result.success?result.data:null;}catch{return null;}
}

function LibraryReturnLink({workId,children,className}:{workId:string;children:ReactNode;className?:string}){
  return <Link href="/library" className={className} onNavigate={()=>{
    try{const saved=libraryLocation();

      if(saved?.workId===workId)sessionStorage.setItem(libraryLocationKey,JSON.stringify({...saved,restore:true}));else sessionStorage.removeItem(libraryLocationKey);
    }catch{}
  }}>{children}</Link>;
}

/** The one header of every public page (home, about, privacy, library, reader, settings). */
export function PublicHeader({children,reading=false}:{children?:ReactNode;reading?:boolean}){const {t}=useTranslator();

return <header className="public-header"><Link href="/" className="public-brand" aria-label={t('header.home')}><span className="public-brand-mark" aria-hidden="true">◌</span>Orbis Tertius</Link><nav aria-label={t('header.nav')}>{!reading&&<Link href="/library">{t('header.library')}</Link>}{children}{!reading&&<Link className="studio-link" href="/studio">{t('header.studio')}</Link>}<ThemeControls/></nav></header>;}

/** A typographic cover: works have no cover art, so the title is set on the brand colour under the ◌ orbit. */
function BookCover({pub,onOpen}:{pub:Publication;onOpen?:()=>void}){const {t}=useTranslator();

return <Link className="book-cover" href={`/read/${pub.workId}`} onNavigate={onOpen} tabIndex={-1} aria-hidden="true"><svg width="170" height="170" viewBox="0 0 170 170"><circle cx="85" cy="85" r="70" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="1.5 7" strokeLinecap="round"/><circle cx="85" cy="85" r="44" fill="none" stroke="currentColor" strokeOpacity=".5"/></svg><span className="book-cover-series">ORBIS TERTIUS</span><span><strong>{pub.title}</strong><small>{t('book.kind')}</small></span></Link>;}

/** One work on a shelf: cover, title and actions, and the first paragraph. number is the library position, left out on the home page. */
function BookEntry({pub:p,number,downloads,onOpen}:{pub:Publication;number?:string;downloads:BookDownload[];onOpen?:()=>void}){
  const {t,date}=useTranslator();

  return <article className="book-entry" id={`library-work-${p.workId}`}><BookCover pub={p} onOpen={onOpen}/><div className="book-info"><span className="book-category">{number&&<><span className="book-no">{number}</span><span className="book-dot">{t('book.numberSeparator')}</span></>}<span className="book-kind">{t('book.kind')}</span></span><Link href={`/read/${p.workId}`} onNavigate={onOpen}><h2>{p.title}</h2></Link><p className="book-subtitle">{p.subtitle}</p><p className="book-description">{p.description}</p><div className="book-actions"><Link className="book-read" href={`/read/${p.workId}`} onNavigate={onOpen}>{t('book.read')}<span aria-hidden="true">→</span></Link>{p.wiki.length>0&&<Link className="book-wiki" href={`/wiki/${p.workId}`}>{t('book.wiki')}</Link>}<BookDownloadMenu files={downloads.filter(file=>file.work_id===p.workId)}/><span>{t('book.published',{date:date(p.publishedAt)})}</span></div></div><div className="book-excerpt"><span>{t('book.excerpt')}</span><p>{plainText(p.scenes[0].content).split('\n\n').find(text=>text.trim())?.replace(/\s+/g,' ').trim()}</p></div></article>;
}

/** Home below the title: the facts line (Korean only; English puts the count in the library link), the links, then the latest work with its date. Nothing about the shelf shows when it is empty or unreadable. */
export function HomeShelf({initial,localPreview,introClassName,title,linkClassNames}:{initial:Publication[];localPreview:boolean;introClassName:string;title:ReactNode;linkClassNames:{row:string;primary:string;quiet:string}}){
  const {data,loading,downloads}=usePublicData(initial,localPreview),{t,date}=useTranslator();
  const latest=loading||!data.length?null:data.reduce((a,b)=>new Date(b.publishedAt).getTime()>new Date(a.publishedAt).getTime()?b:a);
  const facts=latest?t('home.facts',{count:data.length,date:date(latest.publishedAt)}):'';

  return <>
    <section className={introClassName} aria-labelledby="home-title">{title}{facts&&<p className="home-facts">{facts}</p>}<div className={linkClassNames.row}><Link className={linkClassNames.primary} href="/library">{t(data.length>1&&!loading?'home.browseAll':'home.browse',{count:data.length})} <span aria-hidden="true">↗</span></Link><Link className={linkClassNames.quiet} href="/studio">{t('home.studio')} <span aria-hidden="true">→</span></Link></div></section>
    {latest&&<section className="home-recent" aria-labelledby="home-recent-title"><h2 id="home-recent-title">{t('home.recent')}</h2><div className="book-list"><BookEntry pub={latest} downloads={downloads}/></div></section>}
  </>;
}

export function Library({initial,localPreview,error,author:initialAuthor}:{initial:Publication[];localPreview:boolean;error?:string;author?:string}){
  const {data,loading,author,downloads}=usePublicData(initial,localPreview,initialAuthor),{t,date}=useTranslator();
  const [sort,setSort]=useState<LibrarySort>('author');
  const [ready,setReady]=useState(false);
  const returnLocation=useRef<ReturnType<typeof libraryLocation>>(null);
  useEffect(()=>{
    const saved=libraryLocation();returnLocation.current=saved?.restore?saved:null;

    try{setSort(librarySort(saved?.restore?saved.sort:localStorage.getItem(LIBRARY_SORT_KEY)));}catch{}

    setReady(true);
  },[]);
  useEffect(()=>{
    const saved=returnLocation.current;

    if(loading||!ready||!saved)return;
    let cancelled=false;
    // Restore against the selected card after sorting and font loading, including a changed viewport width.
    void document.fonts.ready.then(()=>requestAnimationFrame(()=>{
      if(cancelled)return;
      const card=document.getElementById(`library-work-${saved.workId}`);
      window.scrollTo(0,card?card.getBoundingClientRect().top+window.scrollY-saved.offset:0);
      card?.querySelector<HTMLAnchorElement>('.book-read')?.focus({preventScroll:true});
      returnLocation.current=null;

      try{sessionStorage.removeItem(libraryLocationKey);}catch{}
    }));

    return()=>{cancelled=true;};
  },[loading,ready]);

  function rememberLocation(workId:string){
    try{const card=document.getElementById(`library-work-${workId}`);

      if(card)sessionStorage.setItem(libraryLocationKey,JSON.stringify({workId,sort,offset:card.getBoundingClientRect().top,restore:false}));
    }catch{}
  }

  const ordered=sortPublications(data,sort);
  const latest=data.length?date(Math.max(...data.map(p=>new Date(p.publishedAt).getTime()))):'';

  return <div className="public-site"><PublicHeader/><main className="library"><div className="library-heading"><h1>{t('library.title')}</h1>{!loading&&!error&&<span>{t('library.count',{count:data.length})}</span>}{latest&&<small>{t('library.last',{date:latest})}</small>}</div>{localPreview&&<div className="preview-label">{t('library.preview')}</div>}{error&&<p role="alert">{error}</p>}
    {!error&&<div className="library-sort"><label>{t('library.sort')}<Select aria-label={t('library.sortLabel')} value={sort} onChange={value=>{const next=librarySort(value);setSort(next);

try{localStorage.setItem(LIBRARY_SORT_KEY,next);}catch{}}}>{Object.keys(librarySortLabels).map(key=><option key={key} value={key}>{t(`library.sort.${librarySort(key)}`)}</option>)}</Select></label></div>}
    {loading?<p className="muted">{t('library.loading')}</p>:data.length?<div className="book-list">{ordered.map((p,i)=><BookEntry key={p.id} pub={p} number={String(i+1).padStart(2,'0')} downloads={downloads} onOpen={()=>rememberLocation(p.workId)}/>)}</div>:!error&&<div className="empty-library"><h2>{t('library.empty')}</h2></div>}
    <footer className="public-footer"><span>Orbis Tertius</span>{!loading&&author&&<span>{copyrightNotice(author,data.map(p=>p.publishedAt))}</span>}</footer></main></div>;
}

function NoteLink({id,text,index}:{id:string;text:string;index:number}){
  const [open,setOpen]=useState(false),{t}=useTranslator();

  return <span className="note-anchor" onMouseEnter={()=>setOpen(true)} onMouseLeave={()=>setOpen(false)}><a id={`ref-${id}`} href={`#note-${id}`} className="note-number" aria-label={t('reader.footnoteLabel',{index,text})} onFocus={()=>setOpen(true)} onBlur={()=>setOpen(false)}>{index}</a>{open&&<span className="note-popover" role="tooltip"><strong>{t('reader.footnote',{index})}</strong>{text}</span>}</span>;
}

export function RichReader({content,publication,onWiki}:{content:RichNode;publication:Publication;onWiki:(id:string,link:HTMLElement)=>void}){
  const notes=publication.scenes.flatMap(scene=>footnotes(scene.content)),{t}=useTranslator();

  function node(n:RichNode,key:string):ReactNode{
    if(n.type==='text'){
      let text:ReactNode=n.text;

      for(const m of n.marks||[]){
        if(m.type==='bold')text=<strong>{text}</strong>;else if(m.type==='italic')text=<em>{text}</em>;else if(m.type==='underline')text=<u>{text}</u>;else if(m.type==='strike')text=<s>{text}</s>;else if(m.type==='code')text=<code>{text}</code>;else if(m.type==='superscript')text=<sup>{text}</sup>;else if(m.type==='subscript')text=<sub>{text}</sub>;else if(m.type==='highlight')text=<mark>{text}</mark>;
        // The author picks sizes against the 18px manuscript; the reader's own size choice scales them the same way.
        else if(m.type==='fontSize'){const size=inlineFontSize(m.attrs?.size);

if(size)text=<span style={{fontSize:`${+(size/18).toFixed(4)}em`}}>{text}</span>;}
        else if(m.type==='wikiLink'){const target=String(m.attrs?.targetId||'');const setting=publication.wiki.find(w=>w.id===target);

if(setting)text=<button className="reader-wiki-link" title={setting.summary} aria-haspopup="dialog" onClick={e=>onWiki(target,e.currentTarget)}>{text}</button>;}
        else if(m.type==='link'){const href=String(m.attrs?.href||'');

if(/^https?:\/\//i.test(href))text=<a href={href} target="_blank" rel="noopener noreferrer">{text}</a>;}
      }

      return <span key={key}>{text}</span>;
    }

    if(n.type==='footnote'){const id=String(n.attrs?.noteId||key);const index=notes.findIndex(note=>note.id===id)+1;

return <NoteLink key={key} id={id} index={index} text={String(n.attrs?.text||'')}/>;}

    const children=n.content?.map((c,i)=>node(c,`${key}.${i}`));const blockId=z.string().safeParse(n.attrs?.blockId),id=blockId.success?blockId.data:undefined;
    const style=paragraphStyle(n.attrs);

    if(n.type==='paragraph')return <p key={key} id={id} style={style}>{children}</p>;

    if(n.type==='heading'){const level=Number(n.attrs?.level);

return level===1?<h2 key={key} id={id} style={style}>{children}</h2>:level===3?<h4 key={key} id={id} style={style}>{children}</h4>:<h3 key={key} id={id} style={style}>{children}</h3>;}

    if(n.type==='table'){const widths=tableColumns(n.content?.[0]);

return <div className="reader-table" key={key}><table aria-label={t('reader.table')} style={{minWidth:widths.reduce<number>((sum,w)=>sum+(w??60),0)}}><colgroup>{widths.map((w,i)=><col key={i} style={{width:w}}/>)}</colgroup><tbody>{children}</tbody></table></div>;}

    if(n.type==='tableRow')return <tr key={key}>{children}</tr>;

    if(n.type==='tableHeader')return <th key={key} colSpan={cellSpan(n.attrs?.colspan)} rowSpan={cellSpan(n.attrs?.rowspan)}>{children}</th>;

    if(n.type==='tableCell')return <td key={key} colSpan={cellSpan(n.attrs?.colspan)} rowSpan={cellSpan(n.attrs?.rowspan)}>{children}</td>;

    if(n.type==='blockquote')return <blockquote key={key}>{children}</blockquote>;

    if(n.type==='bulletList')return <ul key={key} style={{listStyleType:listStyleType(n)}}>{children}</ul>;

    if(n.type==='orderedList')return <ol key={key} start={Number(n.attrs?.start)>1?Number(n.attrs?.start):undefined} style={{listStyleType:listStyleType(n)}}>{children}</ol>;

    if(n.type==='listItem')return <li key={key}>{children}</li>;

    if(n.type==='hardBreak')return <br key={key}/>;

    if(n.type==='horizontalRule')return <hr key={key}/>;

    if(n.type==='codeBlock')return <pre key={key}><code>{children}</code></pre>;

    return <span key={key}>{children}</span>;
  }

  return <>{content.content?.map((n,i)=>node(n,String(i)))}</>;
}

export function Reader({workId,initial,localPreview,fontClassName='',author:initialAuthor}:{workId:string;initial:Publication[];localPreview:boolean;fontClassName?:string;author?:string}){
  const {data,loading,author,downloads}=usePublicData(initial,localPreview,initialAuthor);const pub=data.find(p=>p.workId===workId);const {locale,t,date}=useTranslator();
  useRecordView(pub?.workId,!localPreview);
  const [settings,setSettings]=useState(false);const [toc,setToc]=useState(false);const [wikiId,setWikiId]=useState<string|null>(null);const wikiAnchor:PopoverAnchor=useRef(null);
  const [font,setFont]=useState('gowun');const [size,setSize]=useState(19);const [sizeDraft,setSizeDraft]=useState('19');const [width,setWidth]=useState(680);const [theme,setTheme]=useSiteTheme();const [palette,setPalette]=useSitePalette();const [progress,setProgress]=useState(0);
  const restored=useRef(false);
  const [preferencesLoaded,setPreferencesLoaded]=useState(false);
  // The reader's old 밝게/어둡게 preference carries over once, until the site-wide toggle saves its own choice.
  useEffect(()=>{try{const prefs=JSON.parse(localStorage.getItem('orbit-reader-prefs')||'null');

if(prefs){const storedFont=manuscriptFonts.find(item=>item.id===prefs.font);

if(storedFont)setFont(storedFont.id);else if(prefs.font==='sans')setFont('ibm-plex');

if(validFontSize(prefs.size))setSize(prefs.size);

if([580,680,780].includes(prefs.width))setWidth(prefs.width);

if(prefs.theme==='night'&&!localStorage.getItem(THEME_KEY))setTheme('dark');}}catch{}

setPreferencesLoaded(true);},[]);
  useEffect(()=>{if(!preferencesLoaded)return;

try{localStorage.setItem('orbit-reader-prefs',JSON.stringify({font,size,width}));}catch{}},[font,size,width,preferencesLoaded]);
  useEffect(()=>setSizeDraft(String(size)),[size]);

  function commitSize(){const value=Number(sizeDraft);

    if(sizeDraft.trim()&&validFontSize(value))setSize(value);else setSizeDraft(String(size));
  }

  useEffect(()=>{
    if(!pub)return;
    const key=`orbit-reading:${workId}`;let timer:ReturnType<typeof setTimeout>|undefined;

    if(!restored.current){restored.current=true;

try{const saved=JSON.parse(localStorage.getItem(key)||'null');

if(saved?.blockId)requestAnimationFrame(()=>{const el=document.getElementById(saved.blockId);

if(el)window.scrollTo(0,el.getBoundingClientRect().top+window.scrollY-Number(saved.offset||90));});}catch{}}

    const scroll=()=>{const max=document.documentElement.scrollHeight-window.innerHeight;setProgress(max>0?Math.round(window.scrollY/max*100):0);

if(timer)clearTimeout(timer);timer=setTimeout(()=>{const blocks=[...document.querySelectorAll<HTMLElement>('.reading-body p[id]')];const current=blocks.find(el=>el.getBoundingClientRect().top>=-120)||blocks.at(-1);

if(current)try{localStorage.setItem(key,JSON.stringify({blockId:current.id,offset:current.getBoundingClientRect().top,publicationId:pub.id}));}catch{}},300);};

    window.addEventListener('scroll',scroll,{passive:true});

return()=>{window.removeEventListener('scroll',scroll);

if(timer)clearTimeout(timer);};
  },[pub,workId]);

  if(loading)return <div className="public-site"><PublicHeader reading/><p className="public-loading">{t('reader.loading')}</p></div>;

  if(!pub)return <div className="public-site"><PublicHeader reading/><div className="public-loading"><h1>{t('reader.missing')}</h1><LibraryReturnLink workId={workId}>{t('reader.backToLibrary')}</LibraryReturnLink></div></div>;
  const selectedFont=manuscriptFonts.find(item=>item.id===font)||manuscriptFonts[0];
  const sizes=fontSizes.includes(size)?fontSizes:[...fontSizes,size].sort((a,b)=>a-b);
  const wiki=pub.wiki.find(w=>w.id===wikiId);const notes=pub.scenes.flatMap(scene=>footnotes(scene.content)).filter((n,i,a)=>a.findIndex(x=>x.id===n.id)===i);

  return <div className={`public-site reader ${fontClassName}`} style={/* SAFETY: React forwards CSS custom properties whose values here are strings or numbers. */ {'--reading-size':`${size}px`,'--reading-width':`${width}px`,'--reading-font':selectedFont.family} as React.CSSProperties}><PublicHeader reading>{pub.wiki.length>0&&<Link href={`/wiki/${workId}`}>{t('book.wiki')}</Link>}</PublicHeader>
    <div className="reading-controls"><div className="reading-controls-start"><LibraryReturnLink workId={workId} className="reading-library-link"><ArrowLeft size={17} aria-hidden="true"/><span>{t('reader.library')}</span></LibraryReturnLink><button className="reading-compact-control" aria-label={t('reader.toc')} title={t('reader.toc')} onClick={()=>setToc(v=>!v)}><List size={17}/><span className="reading-controls-label">{t('reader.toc')}</span></button></div><span>{pub.title}</span><Popover open={settings} onOpenChange={next=>{setSettings(next);

if(!next)setSizeDraft(String(size));}} align="end" width={340} title={t('reader.settings')} trigger={<button className="reading-compact-control" aria-label={t('reader.settings')} title={t('reader.settings')}><Settings2 size={17}/><span className="reading-controls-label">{t('reader.settings')}</span></button>}><div className="reading-preferences"><label className="reading-font">{t('reader.font')}<Select value={font} onChange={value=>setFont(value)}>{manuscriptFonts.map(item=><option key={item.id} value={item.id}>{locale==='en'?fontNamesEn.get(item.id)??item.label:item.label}</option>)}</Select></label><label>{t('reader.size')}<Select value={size} onChange={value=>setSize(Number(value))}>{sizes.map(value=><option key={value} value={value}>{value}px</option>)}</Select></label><label>{t('reader.sizeInput')}<input type="number" inputMode="decimal" min={10} max={72} step={0.5} value={sizeDraft} onChange={e=>setSizeDraft(e.target.value)} onBlur={commitSize} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commitSize();e.currentTarget.blur();}}}/></label><label>{t('reader.width')}<Select value={width} onChange={value=>setWidth(Number(value))}><option value={580}>{t('reader.width.narrow')}</option><option value={680}>{t('reader.width.default')}</option><option value={780}>{t('reader.width.wide')}</option></Select></label><label>{t('reader.background')}<Select value={theme} onChange={value=>setTheme(value==='dark'?'dark':'light')}><option value="light">{t('reader.background.light')}</option><option value="dark">{t('reader.background.dark')}</option></Select></label><label>{t('reader.theme')}<Select value={palette} onChange={value=>setPalette(preferredPalette(value))}>{paletteOptions.map(p=><option key={p.id} value={p.id}>{paletteName(p.id,locale)}</option>)}</Select></label></div></Popover></div>
    <div className="reading-progress" style={{width:`${progress}%`}}/>
    {toc&&<aside className="reading-toc"><div><h2>{t('reader.toc')}</h2><button aria-label={t('reader.closeToc')} onClick={()=>setToc(false)}><X size={18}/></button></div>{pub.scenes.map(scene=><a key={scene.id} href={`#scene-${scene.id}`} onClick={()=>setToc(false)}>{titleOf(scene,t)}</a>)}</aside>}
    <main className="reading-page"><header className="reading-title"><span>{t('book.kind')}</span><h1>{pub.title}</h1><p>{pub.subtitle}</p></header>{pub.scenes.map(scene=><section key={scene.id} className="reading-scene" id={`scene-${scene.id}`}><div className="reading-scene-title"><span>{scene.chapter}</span><h2>{titleOf(scene,t)}</h2></div><div className="reading-body"><RichReader content={scene.content} publication={pub} onWiki={(id,link)=>{wikiAnchor.current=link;setWikiId(id);}}/></div></section>)}
      {notes.length>0&&<section className="reading-notes"><h2>{t('reader.notes')}</h2><ol>{notes.map((note,i)=><li id={`note-${note.id}`} key={note.id}><a href={`#ref-${note.id}`} aria-label={t('reader.backToText',{index:i+1})}>{i+1}</a><p>{note.text}</p></li>)}</ol></section>}
      <footer className="reading-end"><span>{t('reader.end')}</span><div><LibraryReturnLink workId={workId}>{t('reader.works')}</LibraryReturnLink>{pub.wiki.length>0&&<Link href={`/wiki/${workId}`}>{t('reader.readWiki')}</Link>}<BookDownloadMenu files={downloads.filter(file=>file.work_id===workId)}/></div><small>{t('reader.edition',{date:date(pub.publishedAt)})}</small>{author&&<small className="reading-copyright">{copyrightNotice(author,[pub.publishedAt])}</small>}</footer>
    </main>
    
    <Popover open={!!wiki} onOpenChange={open=>{if(!open)setWikiId(null);}} anchor={wikiAnchor} width={320} className="wiki-card" title={wiki?.title||t('reader.setting')} onReturnFocus={()=>wikiAnchor.current instanceof HTMLElement&&wikiAnchor.current.focus()}>{wiki&&<><span className="wiki-category">{wiki.category}</span><p className="wiki-summary">{wiki.summary}</p><Link className="button" href={`/wiki/${workId}?doc=${wiki.id}`}>{t('reader.openSetting')}</Link></>}</Popover>
  </div>;
}

export function Wiki({workId,initial,localPreview,initialDoc,author:initialAuthor}:{workId:string;initial:Publication[];localPreview:boolean;initialDoc?:string;author?:string}){
  const {data,loading,author}=usePublicData(initial,localPreview,initialAuthor);const pub=data.find(p=>p.workId===workId);
  const [active,setActive]=useState(initialDoc||'');const [query,setQuery]=useState('');const {t}=useTranslator();

  if(loading)return <div className="public-site"><PublicHeader/><p className="public-loading">{t('wiki.loading')}</p></div>;

  if(!pub)return <div className="public-site"><PublicHeader/><div className="public-loading">{t('wiki.missing')}</div></div>;
  const docs=pub.wiki.filter(d=>`${titleOf(d,t)} ${d.summary}`.includes(query));const doc=pub.wiki.find(d=>d.id===active)||docs[0];
  const appearances=doc?pub.scenes.filter(scene=>JSON.stringify(scene.content).includes(doc.id)):[];

  return <div className="public-site"><PublicHeader><Link href={`/read/${workId}`}>{t('book.read')}</Link></PublicHeader><main className="wiki-page"><header className="wiki-heading"><h1>{pub.title} <span>{t('wiki.title')}</span></h1><p>{t('wiki.count',{count:pub.wiki.length})}</p></header><div className="wiki-layout"><aside className="wiki-nav"><input aria-label={t('wiki.search')} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('wiki.searchPlaceholder')}/>{[...new Set(docs.map(d=>d.category))].map(category=><section key={category}><h2>{category}</h2>{docs.filter(d=>d.category===category).map(d=><button key={d.id} className={doc?.id===d.id?'active':''} onClick={()=>{setActive(d.id);history.replaceState(null,'',`?doc=${d.id}`);}}>{titleOf(d,t)}</button>)}</section>)}</aside><article className="wiki-document">{doc?<><span className="wiki-category">{doc.category}</span><h2>{titleOf(doc,t)}</h2><div className="wiki-meta">{t('wiki.of',{title:pub.title})}</div><p className="wiki-summary">{doc.summary}</p><section className="wiki-appearances"><h3><Link2 size={17}/>{t('wiki.appearances')}</h3>{appearances.map(scene=><Link href={`/read/${workId}#scene-${scene.id}`} key={scene.id}>{titleOf(scene,t)}</Link>)}</section></>:<p className="muted">{t('wiki.empty')}</p>}</article></div>{author&&<footer className="public-footer"><span>Orbis Tertius</span><span>{copyrightNotice(author,[pub.publishedAt])}</span></footer>}</main></div>;
}
