import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicAuthorProfile } from '@/components/public-author-profile';
import { PublicHeader } from '@/components/public-site';
import { getPublicAuthorProfile } from '@/lib/public-data';
import { SITE_DESCRIPTION, metaDescription, pageMetadata, plainMarkdown } from '@/lib/site-metadata';
import styles from '../public-info.module.css';

export const dynamic='force-dynamic';

export async function generateMetadata():Promise<Metadata>{
  const profile=await getPublicAuthorProfile().catch(()=>null);

  return pageMetadata({title:'Who I Am',description:metaDescription(plainMarkdown(profile?.bio||''))||SITE_DESCRIPTION,path:'/about'});
}

export default async function AboutPage(){
  let profile:Awaited<ReturnType<typeof getPublicAuthorProfile>>=null,error='';

  try{profile=await getPublicAuthorProfile();}catch{error='자기소개를 불러오지 못했습니다. 잠시 뒤 다시 열어주세요.';}

  return <div className={`public-site ${styles.page}`}>
    <PublicHeader/>
    <main className={styles.document}><h1>Who I Am</h1><PublicAuthorProfile initial={profile} error={error}/></main>
    <footer className={styles.footer}><span>Orbis Tertius</span><div><Link href="/">홈</Link></div></footer>
  </div>;
}
