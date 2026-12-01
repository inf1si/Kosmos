'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { localeCookie, translator, type Locale, type Translator } from '@/lib/i18n';

type LocaleContext={chosen:Locale;choose:(locale:Locale)=>void;translator:Translator};

/** Outside a provider (a component rendered on its own) text is Korean and choosing does nothing. */
const Context=createContext<LocaleContext>({chosen:'ko',choose(){},translator:translator('ko')});

/** The studio is not translated yet, so it stays Korean whatever the device chose. */
const koreanOnly=(path:string|null)=>!!path&&(path==='/studio'||path.startsWith('/studio/'));

/** Holds the device's interface language from the request cookie; choosing one saves the cookie and redraws server-rendered text. */
export function LocaleProvider({initial,children}:{initial:Locale;children:ReactNode}){
  const [chosen,setChosen]=useState(initial),router=useRouter(),path=usePathname();
  const shown:Locale=koreanOnly(path)?'ko':chosen;

  useEffect(()=>setChosen(initial),[initial]);
  useEffect(()=>{document.documentElement.lang=shown;},[shown]);

  const value=useMemo<LocaleContext>(()=>({chosen,translator:translator(shown),choose(next){
    if(next===chosen)return;
    document.cookie=localeCookie(next);
    setChosen(next);
    router.refresh();
  }}),[chosen,shown,router]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Text and formats in the language shown on this page. */
export function useTranslator(){return useContext(Context).translator;}

/** The language this device chose, and the call that changes it. */
export function useLocaleChoice():[Locale,(locale:Locale)=>void]{const {chosen,choose}=useContext(Context);

  return [chosen,choose];}
