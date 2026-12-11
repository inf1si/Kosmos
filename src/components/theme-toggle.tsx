'use client';

import { useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Binary, CassetteTape, CircleDashed, CircuitBoard, Clapperboard, Cpu, Crosshair, Diamond, Disc3, Feather, Flame, Flower2, Fuel, Gem, Hexagon, Infinity as InfinityIcon, Landmark, Moon, Orbit, Radar, RectangleVertical, Rocket, ScanEye, Scroll, SquareTerminal, Sun, Sunset, ThumbsUp } from 'lucide-react';
import { Popover } from './primitives';
import { LOCALES, localeNames, type Locale } from '@/lib/i18n';
import { paletteNamesEn } from '@/lib/i18n/messages';
import { useLocaleChoice, useTranslator } from './locale-provider';
import { DEFAULT_PALETTE, PALETTE_KEY, THEME_KEY, preferredPalette, preferredTheme, type SitePalette, type SiteTheme } from '@/lib/theme';

/** Names and buttons of the colour families, in picker order. */
export const paletteOptions:{id:SitePalette;name:string}[]=[{id:'cassette',name:'카세트'},{id:'violet',name:'보라'},{id:'cyber',name:'사이버'},{id:'ink',name:'잉크'},{id:'columbia',name:'컬럼비아'},{id:'nasapunk',name:'나사펑크'},{id:'diesel',name:'디젤'},{id:'noir',name:'누아르'},{id:'forerunner',name:'선조 유적'},{id:'spartan',name:'117'},{id:'redbook',name:'붉은 책'},{id:'silmaril',name:'에아렌델'},{id:'babel',name:'바벨'},{id:'infinity',name:'무한'},{id:'hitchhiker',name:'히치하이커'},{id:'tron',name:'그리드'},{id:'matrix',name:'매트릭스'},{id:'protoss',name:'황금함대'},{id:'tatooine',name:'두 태양'},{id:'empire',name:'제국'},{id:'odyssey',name:'오디세이'},{id:'nostromo',name:'마더'},{id:'inquiry',name:'탐구'},{id:'singularity',name:'특이점'},{id:'essence',name:'정수'},{id:'relic',name:'고대 회로'},{id:'orbit',name:'궤도'}];

/** A colour family's name in the given language. */
export function paletteName(id:SitePalette,locale:Locale){return locale==='en'?paletteNamesEn[id]:paletteOptions.find(p=>p.id===id)?.name??id;}

/** One icon per colour family: header picker, settings 색 계열 cards. */
export const paletteIcons:Record<SitePalette,ReactNode>={violet:<span className="palette-swatch" aria-hidden="true"/>,cassette:<CassetteTape size={15}/>,cyber:<Cpu size={15}/>,ink:<Feather size={15}/>,columbia:<Landmark size={15}/>,nasapunk:<Rocket size={15}/>,diesel:<Fuel size={15}/>,noir:<Clapperboard size={15}/>,forerunner:<Orbit size={15}/>,spartan:<Crosshair size={15}/>,redbook:<Scroll size={15}/>,silmaril:<Gem size={15}/>,babel:<Hexagon size={15}/>,infinity:<InfinityIcon size={15}/>,hitchhiker:<ThumbsUp size={15}/>,tron:<Disc3 size={15}/>,matrix:<Binary size={15}/>,protoss:<Diamond size={15}/>,tatooine:<Sunset size={15}/>,empire:<Radar size={15}/>,odyssey:<RectangleVertical size={15}/>,nostromo:<SquareTerminal size={15}/>,inquiry:<ScanEye size={15}/>,singularity:<Flower2 size={15}/>,essence:<Flame size={15}/>,relic:<CircuitBoard size={15}/>,orbit:<CircleDashed size={15}/>};

function attribute(name:string){return document.documentElement.getAttribute(name);}

function subscribe(onChange:()=>void){const observer=new MutationObserver(onChange);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-palette']});

return()=>observer.disconnect();}

function stored(key:string){try{return localStorage.getItem(key);}catch{return null;}}

function save(key:string,value:string){try{localStorage.setItem(key,value);}catch{}}

const modeEvent='kosmos-theme-mode-change';

function subscribeMode(onChange:()=>void){window.addEventListener('storage',onChange);window.addEventListener(modeEvent,onChange);

return()=>{window.removeEventListener('storage',onChange);window.removeEventListener(modeEvent,onChange);};}

// React's development remount clears attributes the head script set; put them back before paint. No-op in production.
// Without a saved brightness the page also follows the device setting while it is open.
function useRestoredAttributes(){useLayoutEffect(()=>{const root=document.documentElement,media=matchMedia('(prefers-color-scheme: dark)');

if(!root.hasAttribute('data-theme'))root.setAttribute('data-theme',preferredTheme(stored(THEME_KEY),media.matches));

if(!root.hasAttribute('data-palette'))root.setAttribute('data-palette',preferredPalette(stored(PALETTE_KEY)));const follow=()=>{if(!stored(THEME_KEY))root.setAttribute('data-theme',media.matches?'dark':'light');};

media.addEventListener('change',follow);

return()=>media.removeEventListener('change',follow);},[]);}

/** The public site's light/dark mode, kept on <html data-theme> by the head script in the root layout. */
export function useSiteTheme():[SiteTheme,(theme:SiteTheme)=>void]{
  const theme=useSyncExternalStore(subscribe,()=>attribute('data-theme')==='dark'?'dark':'light',():SiteTheme=>'light');
  useRestoredAttributes();

  return [theme,next=>{document.documentElement.setAttribute('data-theme',next);save(THEME_KEY,next);window.dispatchEvent(new Event(modeEvent));}];
}

export type ThemeMode=SiteTheme|'system';

/** Brightness as chosen: a saved light/dark, or 'system' when no choice is saved and the device setting applies. */
export function useThemeMode():[ThemeMode,(mode:ThemeMode)=>void]{
  const saved=useSyncExternalStore(subscribeMode,()=>stored(THEME_KEY),()=>null);
  useSiteTheme();
  const mode:ThemeMode=saved==='light'||saved==='dark'?saved:'system';

  return [mode,next=>{
    if(next==='system'){try{localStorage.removeItem(THEME_KEY);}catch{}

document.documentElement.setAttribute('data-theme',matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');}
    else{document.documentElement.setAttribute('data-theme',next);save(THEME_KEY,next);}

    window.dispatchEvent(new Event(modeEvent));
  }];
}

/** The public site's colour family, kept on <html data-palette>. */
export function useSitePalette():[SitePalette,(palette:SitePalette)=>void]{
  const palette=useSyncExternalStore(subscribe,()=>preferredPalette(attribute('data-palette')),():SitePalette=>DEFAULT_PALETTE);
  useRestoredAttributes();

  return [palette,next=>{document.documentElement.setAttribute('data-palette',next);save(PALETTE_KEY,next);}];
}

/** Light/dark switch alone; the studio sidebars use it and leave the colour family to Settings. */
export function ThemeToggle(){
  const [theme,setTheme]=useSiteTheme(),{t}=useTranslator();
  const label=t(theme==='dark'?'theme.toLight':'theme.toDark');

  return <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?<Sun size={16}/>:<Moon size={16}/>}</button>;
}

/** Language and colour family picker for the public header: one button showing the current family, both lists in a popover. */
export function ThemeControls(){
  const [palette,setPalette]=useSitePalette();const [open,setOpen]=useState(false);const [chosen,choose]=useLocaleChoice();const {locale,t}=useTranslator();
  const current=t('theme.trigger',{name:paletteName(palette,locale)});

  return <div className="theme-controls"><Popover open={open} onOpenChange={setOpen} align="end" width={260} title={t('display.title')} className="palette-popover" trigger={<button type="button" className="theme-toggle palette-trigger" aria-label={current} title={current}>{paletteIcons[palette]}</button>}>
    <div className="palette-picker language-picker" role="group" aria-label={t('language.label')}>
      {LOCALES.map(id=><button type="button" key={id} lang={id} aria-pressed={chosen===id} onClick={()=>choose(id)}>{localeNames[id]}</button>)}
    </div>
    <div className="palette-picker" role="group" aria-label={t('theme.title')}>
      {paletteOptions.map(({id})=>{const name=paletteName(id,locale);

        return <button type="button" key={id} aria-pressed={palette===id} aria-label={t('theme.option',{name})} onClick={()=>setPalette(id)}>{paletteIcons[id]}<span>{name}</span></button>;})}
    </div>
  </Popover><ThemeToggle/></div>;
}
