import { en, ko, type MessageKey, type MessageVars } from './messages';

export type { MessageKey, MessageVars };

/** Interface languages, the default first. */
export const LOCALES=['ko','en'] as const;

export type Locale=(typeof LOCALES)[number];

export const DEFAULT_LOCALE:Locale='ko';

/** The device's chosen interface language. A cookie, so server-rendered pages come out in it. */
export const LOCALE_COOKIE='orbis-locale';

/** Each language named in itself, as the picker shows it. */
export const localeNames:Record<Locale,string>={ko:'한국어',en:'English'};

const intlTags:Record<Locale,string>={ko:'ko-KR',en:'en-US'};

const dictionaries={ko,en};

/** A saved or requested value as a supported language; anything else is the default. */
export function parseLocale(value:string|null|undefined):Locale{return LOCALES.find(locale=>locale===value)??DEFAULT_LOCALE;}

/** The Set-Cookie value that remembers a language on this device for a year. */
export function localeCookie(locale:Locale){return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;}

export type Translator={locale:Locale;t:(key:MessageKey,vars?:MessageVars)=>string;date:(value:string|number|Date)=>string;number:(value:number)=>string};

/** Text and formats for one language. Korean dates keep the form the pages used before (2026. 12. 1.). */
export function translator(locale:Locale):Translator{
  const dictionary=dictionaries[locale],tag=intlTags[locale];

  return {
    locale,
    t(key,vars={}){
      const message=dictionary[key],text=typeof message==='function'?message(vars):message;

      return text.replace(/\{(\w+)\}/g,(slot,name:string)=>name in vars?String(vars[name]):slot);
    },
    date:value=>new Date(value).toLocaleDateString(tag,locale==='en'?{year:'numeric',month:'short',day:'numeric'}:undefined),
    number:value=>value.toLocaleString(tag),
  };
}
