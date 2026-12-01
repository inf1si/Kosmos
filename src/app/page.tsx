import type { Metadata } from 'next';
import Link from 'next/link';
import { HomeShelf, PublicHeader } from '@/components/public-site';
import { getPublicData } from '@/lib/public-data';
import { SITE_DESCRIPTION, pageMetadata } from '@/lib/site-metadata';
import styles from './public-info.module.css';

export const metadata: Metadata = pageMetadata({ description: SITE_DESCRIPTION, path: '/' });

// The shelf facts and the latest work are read on each request, like the library.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const data = await getPublicData().catch(() => []);
  const localPreview = !(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) && (process.env.NODE_ENV === 'development' || process.env.ALLOW_LOCAL_PREVIEW === 'true');

  return (
    <div className={`public-site ${styles.page}`}>
      <PublicHeader />

      <main className={styles.home}>
        <HomeShelf
          initial={data}
          localPreview={localPreview}
          introClassName={styles.intro}
          title={<h1 id="home-title">Orbis Tertius</h1>}
          actions={
            <div className={styles.actions}>
              <Link className={styles.primaryLink} href="/library">서재 둘러보기 <span aria-hidden="true">↗</span></Link>
              <Link className={styles.quietLink} href="/studio">작가 집필실 <span aria-hidden="true">→</span></Link>
            </div>
          }
        />
      </main>

      <footer className={styles.footer}>
        <span>Orbis Tertius</span>
        <div><Link href="/about">자기소개</Link></div>
      </footer>
    </div>
  );
}
