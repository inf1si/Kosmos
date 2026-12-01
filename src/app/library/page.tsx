import type { Metadata } from 'next';
import { libraryDescription, pageMetadata } from '@/lib/site-metadata';
import { Library } from '@/components/public-site';
import { getPublicAuthorName, getPublicData } from '@/lib/public-data';
import { requestTranslator } from '@/lib/i18n/server';

export const dynamic='force-dynamic';

export async function generateMetadata():Promise<Metadata>{
  const [data,author,{locale,t}]=await Promise.all([getPublicData().catch(()=>[]),getPublicAuthorName(),requestTranslator()]);

  return pageMetadata({title:t('library.meta'),description:libraryDescription(data,author,locale),path:'/library',locale});
}

export default async function LibraryPage(){let data:Awaited<ReturnType<typeof getPublicData>>=[];let error='';

try{data=await getPublicData();}catch{error=(await requestTranslator()).t('library.error');}

const localPreview=!(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)&&(process.env.NODE_ENV==='development'||process.env.ALLOW_LOCAL_PREVIEW==='true');

return <Library initial={data} localPreview={localPreview} error={error} author={await getPublicAuthorName()}/>;}
