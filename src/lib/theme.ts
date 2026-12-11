export type SiteTheme='light'|'dark';

export type SitePalette='violet'|'cassette'|'cyber'|'ink'|'columbia'|'nasapunk'|'diesel'|'noir'|'forerunner'|'spartan'|'redbook'|'silmaril'|'babel'|'infinity'|'hitchhiker'|'tron'|'matrix'|'protoss'|'tatooine'|'empire'|'odyssey'|'nostromo'|'inquiry'|'singularity'|'essence'|'relic'|'orbit';

/** Every colour family, the default first. */
export const PALETTES:readonly SitePalette[]=['cassette','violet','cyber','ink','columbia','nasapunk','diesel','noir','forerunner','spartan','redbook','silmaril','babel','infinity','hitchhiker','tron','matrix','protoss','tatooine','empire','odyssey','nostromo','inquiry','singularity','essence','relic','orbit'];

/** The colour family before a reader picks one. */
export const DEFAULT_PALETTE:SitePalette='cassette';

export const THEME_KEY='orbis-theme';

export const PALETTE_KEY='orbis-palette';

/** The reader's saved choice, else the device setting. */
export function preferredTheme(stored:string|null,systemDark:boolean):SiteTheme{return stored==='light'||stored==='dark'?stored:systemDark?'dark':'light';}

/** The reader's saved colour family, else the default. */
export function preferredPalette(stored:string|null):SitePalette{return PALETTES.find(p=>p===stored)??DEFAULT_PALETTE;}

/** Runs in <head> before the first paint so a page never flashes the other theme. Same rules as preferredTheme and preferredPalette. */
export const themeScript=`(function(){var r=document.documentElement,p=null;try{var s=localStorage.getItem(${JSON.stringify(THEME_KEY)});r.setAttribute("data-theme",s==="light"||s==="dark"?s:(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"));p=localStorage.getItem(${JSON.stringify(PALETTE_KEY)})}catch(e){}r.setAttribute("data-palette",${JSON.stringify(PALETTES)}.indexOf(p)>=0?p:${JSON.stringify(DEFAULT_PALETTE)})})()`;
