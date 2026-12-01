import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicAuthorProfile } from '@/components/public-author-profile';
import { PublicHeader } from '@/components/public-site';
import { getPublicAuthorProfile } from '@/lib/public-data';
import { metaDescription, pageMetadata, plainMarkdown } from '@/lib/site-metadata';
import { requestTranslator } from '@/lib/i18n/server';
import styles from '../public-info.module.css';

export const dynamic='force-dynamic';

export async function generateMetadata():Promise<Metadata>{
  const [profile,{locale,t}]=await Promise.all([getPublicAuthorProfile().catch(()=>null),requestTranslator()]);

  return pageMetadata({title:'Who I Am',description:metaDescription(plainMarkdown(profile?.bio||''))||t('site.description'),path:'/about',locale});
}

export default async function AboutPage(){
  let profile:Awaited<ReturnType<typeof getPublicAuthorProfile>>=null,error='';const {t}=await requestTranslator();

  try{profile=await getPublicAuthorProfile();}catch{error=t('about.error');}

  return <div className={`public-site ${styles.page}`}>
    <PublicHeader/>
    <main className={styles.document}><h1>Who I Am</h1><PublicAuthorProfile initial={profile} error={error}/></main>
    <footer className={styles.footer}><span>Orbis Tertius</span><div><Link href="/">{t('footer.home')}</Link></div></footer>
  </div>;
}
