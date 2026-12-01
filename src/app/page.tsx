import type { Metadata } from 'next';
import Link from 'next/link';
import { HomeShelf, PublicHeader } from '@/components/public-site';
import { getPublicData } from '@/lib/public-data';
import { pageMetadata } from '@/lib/site-metadata';
import { requestTranslator } from '@/lib/i18n/server';
import styles from './public-info.module.css';

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await requestTranslator();

  return pageMetadata({ description: t('site.description'), path: '/', locale });
}

// The shelf facts and the latest work are read on each request, like the library.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const [data, { t }] = await Promise.all([getPublicData().catch(() => []), requestTranslator()]);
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
              <Link className={styles.primaryLink} href="/library">{t('home.browse')} <span aria-hidden="true">↗</span></Link>
              <Link className={styles.quietLink} href="/studio">{t('home.studio')} <span aria-hidden="true">→</span></Link>
            </div>
          }
        />
      </main>

      <footer className={styles.footer}>
        <span>Orbis Tertius</span>
        <div><Link href="/about">{t('footer.about')}</Link></div>
      </footer>
    </div>
  );
}
