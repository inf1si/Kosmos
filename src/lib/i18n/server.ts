import { cookies } from 'next/headers';
import { LOCALE_COOKIE, parseLocale, translator } from '.';

/** The language this request asked for through the device cookie. */
export async function requestLocale(){return parseLocale((await cookies()).get(LOCALE_COOKIE)?.value);}

/** Text and formats for this request's language, for server components and metadata. */
export async function requestTranslator(){return translator(await requestLocale());}
