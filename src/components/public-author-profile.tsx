'use client';

import { useEffect, useState } from 'react';
import type { PublishedProfile } from '@/lib/author-profile';
import { renderProfileMarkdown } from '@/lib/profile-markdown';
import { cloudConfigured, publicAuthorProfile } from '@/lib/cloud';
import styles from '@/app/public-info.module.css';
import { useTranslator } from './locale-provider';

export function PublicAuthorProfile({initial,error:initialError}:{initial:PublishedProfile|null;error:string}){
  const [profile,setProfile]=useState(initial),[failed,setFailed]=useState(!!initialError),{t}=useTranslator();
  useEffect(()=>{let active=true;

    if(!cloudConfigured)return;
    publicAuthorProfile().then(value=>{if(active){setProfile(value);setFailed(false);}}).catch(()=>{if(active)setFailed(true);});

    return()=>{active=false;};
  },[]);

  return <>{failed?<p className={styles.documentLead} role="alert">{t('about.error')}</p>:profile?<section aria-label={t('about.profile')}>{profile.name&&<h2>{profile.name}</h2>}<div className={styles.bio} dangerouslySetInnerHTML={{__html:renderProfileMarkdown(profile.bio)}}/></section>:<p className={styles.documentLead}>{t('about.empty')}</p>}</>;
}
