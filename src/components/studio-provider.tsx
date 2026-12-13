'use client';

import { assetSchema } from '@/lib/model';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Workspace, LocalRecord, uid, Revision, Publication, makePublication, withdrawPublication, AssetMeta } from '@/lib/model';
import { seedWorkspace } from '@/lib/seed';
import { db, openLocal, writeLocal, checkpoint, LocalConflict, listRevisions } from '@/lib/database';
import { cloud, cloudConfigured, fetchCloud, initializeCloud, saveCloud, agentCommitAt, publishCloud, unpublishCloud, authorLibrary, reorderLibrary, cloudRevisions, cloudRevision, type ServerRevision } from '@/lib/cloud';
import { previewPositions, previewPublicationPosition, previewPublications, reorderPreviewLibrary, type LibraryItem } from '@/lib/library-order';
import { createBackupArchive, readBackup } from '@/lib/backup';
import { prepareImport, exportInterchange, type ImportBundle, type ImportChoice, type ExportFormat, type TransferDownload } from '@/lib/interchange';
import type { Work } from '@/lib/model';
import { prepareFolderWork, prepareNoteCopy, prepareNoteImport } from '@/lib/personal-notes';
import { trashNote as moveNoteToTrash, trashDocument as moveDocumentToTrash, trashDocumentFolder as moveDocumentFolderToTrash, trashNoteFolder as moveNoteFolderToTrash, trashWork as moveWorkToTrash, restoreTrash as restoreTrashItem, purgeTrash as purgeTrashItems } from '@/lib/workspace-trash';
import type { NovelDocument } from '@/lib/model';
import { isRejectedLegacyTrashSave,isRejectedWorkspace,recoverLegacyTrash } from '@/lib/sync-recovery';
import { prepareTemplate, prepareTemplateApplication, removeTemplate, type TemplateSource, type TemplateTarget } from '@/lib/workspace-templates';
import { useAppPreferences } from './use-app-preferences';
import { applyWorkspaceEdit, prepareRestoredWorkspace } from '@/lib/workspace-merge';
import { agentCommitJoiner } from '@/lib/writing-agent';

type Conflict={local:Workspace;remote:Workspace;localVersion:number;cloudVersion:number;remoteCloudVersion?:number};

type StudioContextValue={
  state:Workspace|null;namespace:string;loading:boolean;status:string;error:string;conflict:Conflict|null;
  user:string|null;canUse:boolean;epoch:number;lastExportAt:string|null;
  /** Remount key for a document, note or tree: changes on a full reload and when a joined agent commit changed that item. */
  viewKey:(id:string)=>string;
  update:(fn:(state:Workspace)=>Workspace)=>void;
  snapshot:(label:string)=>Promise<void>;revisions:()=>Promise<Revision[]>;restore:(data:Workspace)=>Promise<void>;
  serverRevisions:()=>Promise<ServerRevision[]>;restoreServerRevision:(id:string)=>Promise<void>;
  exportBackup:()=>Promise<TransferDownload&{revisions:number;omitted:number}>;importBackup:(file:File)=>Promise<void>;
  importDocuments:(bundle:ImportBundle,choices:ImportChoice[],target:{workId:string}|{title:string;form:Work['form']})=>Promise<string>;
  exportDocuments:(workId:string,documentIds:string[],format:ExportFormat)=>Promise<TransferDownload>;
  captureBookWork:(workId:string)=>Promise<Work>;
  publish:(reviewed:Work,sceneIds:string[])=>Promise<Publication>;unpublish:(workId:string)=>Promise<void>;
  libraryPublications:()=>Promise<LibraryItem[]>;setLibraryOrder:(ids:string[])=>Promise<LibraryItem[]>;
  addAsset:(workId:string,docId:string,file:File)=>Promise<void>;
  copyNoteImages:(noteId:string,ids:string[],isCurrent:()=>boolean)=>Promise<Map<string,string>>;
  addNoteAsset:(noteId:string,file:File)=>Promise<string>;importNotes:(bundle:ImportBundle,folderTitle:string,spaceId?:string)=>Promise<{folderId:string;count:number}>;createWorkFromFolder:(folderId:string,target:{title:string;form:Work['form']})=>Promise<string>;copyNote:(noteId:string,workId:string,kind:NovelDocument['kind'])=>Promise<string>;
  trashNote:(noteId:string)=>Promise<void>;
  trashDocument:(workId:string,docId:string)=>Promise<string>;trashWork:(workId:string)=>Promise<void>;
  trashDocumentFolder:(workId:string,folderId:string)=>Promise<string>;trashNoteFolder:(folderId:string)=>Promise<void>;
  restoreTrash:(id:string)=>Promise<void>;purgeTrash:(ids:string[])=>Promise<void>;
  resolve:(choice:'local'|'remote')=>Promise<void>;login:(email:string,password:string)=>Promise<void>;logout:()=>Promise<void>;
  flush:()=>Promise<void>;syncedRecord:()=>Promise<LocalRecord>;syncNow:()=>Promise<void>;refreshCloud:()=>Promise<void>;clearError:()=>void;
  saveTemplate:(source:TemplateSource,selected:string[],name:string)=>Promise<string>;
  applyTemplate:(id:string,target:TemplateTarget)=>Promise<string[]>;deleteTemplate:(id:string)=>Promise<void>;
};

const Context=createContext<StudioContextValue|null>(null);

export function useStudio(){const c=useContext(Context);

if(!c)throw new Error('Studio provider missing');

return c;}

export function StudioProvider({children,localPreview}:{children:ReactNode;localPreview:boolean}){
  const [state,setState]=useState<Workspace|null>(null);const dataRef=useRef<Workspace|null>(null);
  const [{checkpointMinutes}]=useAppPreferences();
  const [namespace,setNamespace]=useState('preview');const namespaceRef=useRef('preview');
  const [user,setUser]=useState<string|null>(null);const [loading,setLoading]=useState(true);
  const [status,setStatus]=useState('불러오는 중');const [error,setError]=useState('');const [conflict,setConflict]=useState<Conflict|null>(null);
  const conflictRef=useRef<Conflict|null>(null);const [epoch,setEpoch]=useState(0);const [lastExportAt,setLastExportAt]=useState<string|null>(null);
  const recordRef=useRef<LocalRecord|null>(null);const saveQueue=useRef<Promise<void>>(Promise.resolve());
  const channelRef=useRef<BroadcastChannel|null>(null);const cloudId=useRef<string|null>(null);
  const syncing=useRef(false);const syncPromise=useRef<Promise<void>|null>(null);const timer=useRef<ReturnType<typeof setTimeout>|null>(null);const pending=useRef(0);
  const openedFor=useRef<string|null|undefined>(undefined);
  const [joined,setJoined]=useState<Record<string,number>>({});const updateRef=useRef<StudioContextValue['update']>(()=>{});
  const syncError=useRef<string|null>(null);
  const rejectedSave=useRef<Pick<LocalRecord,'namespace'|'localVersion'>|null>(null);
  const canUse=cloudConfigured?!!user:localPreview;

  const showConflict=useCallback((value:Pick<Conflict,'local'|'remote'|'remoteCloudVersion'>,base=recordRef.current)=>{
    if(!base)return;
    const snapshot={...value,localVersion:base.localVersion,cloudVersion:base.cloudVersion};
    conflictRef.current=snapshot;setConflict(snapshot);setStatus('충돌 확인 필요');
  },[]);

  const setCurrent=useCallback((data:Workspace)=>{dataRef.current=data;setState(data);},[]);

  // One agent commit on top of what this device last saw is joined with unsent edits elsewhere. Anything else stays a conflict.
  const joinAgent=useCallback(async(remote:Workspace,remoteVersion:number,baseVersion:number)=>{
    const target=namespaceRef.current,local=dataRef.current;

    if(!local||remoteVersion!==baseVersion+1)return false;
    const commit=await agentCommitAt(remoteVersion);

    if(!commit||commit.workspace_id!==cloudId.current||commit.applied_version!==remoteVersion)return false;
    const join=await agentCommitJoiner(local,remote,commit);

    if(!join||namespaceRef.current!==target)return false;

    try{await checkpoint(target,local,'작업 대화 변경을 합치기 전');}catch{return false;}

    if(namespaceRef.current!==target||conflictRef.current)return false;

    // A join always names its scope, so an empty list means the scope was edited after the check.
    const changed:string[]=[];

    // Join against the newest local state in the tick that stores it, so a keystroke in between is neither lost nor allowed to drop the agent's work.
    updateRef.current(state=>{const next=join(state);changed.push(...next?.changed??[]);

return next?.state??state;});

    if(!changed.length)return false;

    const step=saveQueue.current.then(()=>db.transaction('rw',db.workspaces,async()=>{
      const row=await db.workspaces.get(target);

      if(!row||row.localVersion!==recordRef.current?.localVersion||row.cloudVersion!==baseVersion||conflictRef.current||namespaceRef.current!==target)throw new Error('원고가 바뀌었습니다.');
      const next={...row,cloudVersion:remoteVersion,pendingRequest:undefined};await db.workspaces.put(next);recordRef.current=next;
    }));

    saveQueue.current=step.catch(()=>{});

    try{await step;}catch{return false;}

    setJoined(old=>({...old,...Object.fromEntries(changed.map(id=>[id,(old[id]||0)+1]))}));

    return true;
  },[]);

  const syncNow=useCallback(async()=>{
    if(syncPromise.current)return syncPromise.current;

    if(!cloudConfigured||!cloudId.current||conflictRef.current)return;

    const run=(async()=>{
      for(let pass=0;pass<5;pass++){
        await saveQueue.current;

        if(!navigator.onLine){setStatus('연결 끊김, 이 기기에 저장됨');

return;}

        const targetNamespace=namespaceRef.current,targetCloudId=cloudId.current;

        if(!targetCloudId||conflictRef.current)return;

        if(rejectedSave.current?.namespace===targetNamespace&&rejectedSave.current.localVersion===recordRef.current?.localVersion)return;

        // Reserve the ID and payload together. All tabs replay the same unacknowledged operation.
        const operation=await db.transaction('rw',db.workspaces,async()=>{
          const row=await db.workspaces.get(targetNamespace);

          if(!row?.dirty||row.localVersion!==recordRef.current?.localVersion||conflictRef.current||namespaceRef.current!==targetNamespace)return;

          if(row.pendingRequest?.baseVersion===row.cloudVersion)return row.pendingRequest;
          const request={id:uid(),localVersion:row.localVersion,baseVersion:row.cloudVersion,data:row.data};
          await db.workspaces.put({...row,pendingRequest:request});

          return request;
        }).catch(()=>{
          if(namespaceRef.current===targetNamespace){
            setStatus('클라우드 재시도 필요');
            setError('기기 저장 상태를 확인하지 못했습니다. ZIP으로 백업하세요.');
          }
        });

        if(!operation||namespaceRef.current!==targetNamespace||conflictRef.current)return;
        syncing.current=true;setStatus('클라우드 동기화 중');
        let keepGoing=false;

        try{
          const result=await saveCloud(targetCloudId,operation.baseVersion,operation.data,operation.id);

          if(namespaceRef.current!==targetNamespace)return;

          if(result.status==='conflict'){
            const latest=await db.workspaces.get(targetNamespace);

            if(namespaceRef.current!==targetNamespace||latest?.pendingRequest?.id!==operation.id||conflictRef.current)return;

            if(latest.localVersion!==recordRef.current?.localVersion){
              showConflict({local:dataRef.current!,remote:latest.data},latest);

              return;
            }

            if(await joinAgent(result.payload!,result.version,operation.baseVersion)){keepGoing=true;continue;}

            try{await checkpoint(targetNamespace,dataRef.current!,'클라우드 충돌, 기기 원고');}catch{setError('충돌 원고를 이력에 저장하지 못했습니다. ZIP으로 보관하세요.');}

            if(namespaceRef.current===targetNamespace&&!conflictRef.current)showConflict({local:dataRef.current!,remote:result.payload!,remoteCloudVersion:result.version});

return;
          }

          await db.transaction('rw',db.workspaces,async()=>{
            const current=await db.workspaces.get(targetNamespace);

            if(!current||current.pendingRequest?.id!==operation.id||current.cloudVersion!==operation.baseVersion||namespaceRef.current!==targetNamespace)return;
            const next={...current,cloudVersion:result.version,dirty:current.localVersion!==operation.localVersion,pendingRequest:undefined};
            await db.workspaces.put(next);

            if(namespaceRef.current!==targetNamespace||current.localVersion!==recordRef.current?.localVersion||conflictRef.current)return;
            recordRef.current=next;
            keepGoing=next.dirty;
            channelRef.current?.postMessage({version:next.localVersion});

            if(pending.current)return;
            setStatus(next.dirty?'이 기기에 저장됨, 전송 대기':'클라우드 동기화됨');
          });
          const message=syncError.current;setError(value=>value===message?'':value);syncError.current=null;
        }catch(e){
          try{
            if(isRejectedWorkspace(e instanceof Error?e:undefined,operation.data)){
              const rejected=await db.transaction('rw',db.workspaces,async()=>{
                const latest=await db.workspaces.get(targetNamespace);

                if(namespaceRef.current!==targetNamespace||latest?.pendingRequest?.id!==operation.id||latest.cloudVersion!==operation.baseVersion)return;
                await db.workspaces.put({...latest,pendingRequest:undefined});

                return latest;
              });

              if(!rejected||rejected.localVersion!==recordRef.current?.localVersion)return;

              if(rejected.localVersion!==operation.localVersion)continue;
              rejectedSave.current={namespace:targetNamespace,localVersion:rejected.localVersion};
              throw new Error('클라우드 저장 용량을 초과했습니다. ZIP으로 백업한 뒤 원고 용량을 줄이세요.');
            }

            if(!isRejectedLegacyTrashSave(e instanceof Error?e:undefined,operation.data))throw e;
            const remote=await fetchCloud();

            if(!remote||remote.id!==targetCloudId||namespaceRef.current!==targetNamespace)throw e;

            // Serialize recovery with edits: use the latest local body, not the rejected snapshot.
            const recovery=saveQueue.current.then(async()=>{
              await db.transaction('rw',db.workspaces,async()=>{
                const current=await db.workspaces.get(targetNamespace);

                if(namespaceRef.current!==targetNamespace||cloudId.current!==targetCloudId||!current||current.pendingRequest?.id!==operation.id||current.cloudVersion!==operation.baseVersion)return;

                if(current.localVersion!==recordRef.current?.localVersion){showConflict({local:dataRef.current!,remote:current.data},current);

return;}

                const data=remote.version===current.cloudVersion?recoverLegacyTrash(current.data,remote.data):null;

                if(!data){showConflict({local:dataRef.current!,remote:remote.data,remoteCloudVersion:remote.version});

return;}

                const next={...current,data,pendingRequest:undefined};
                await db.workspaces.put(next);

if(namespaceRef.current!==targetNamespace)return;recordRef.current=next;

                // Only an absent empty field is added; preserve edits already displayed/queued.
                if(dataRef.current&&dataRef.current.trash===undefined)setCurrent({...dataRef.current,trash:data.trash});
                keepGoing=true;setStatus('이 기기에 저장됨, 전송 대기');
              });
            });

            // A failed compatibility read/write must not poison subsequent local saves.
            saveQueue.current=recovery.catch(()=>{});await recovery;
          }catch(failure){const message=failure instanceof Error?failure.message:'클라우드 저장을 완료하지 못했습니다.';syncError.current=message;setError(message);setStatus('이 기기에 저장됨, 클라우드 재시도 필요');

return;}
        }

        if(!keepGoing)return;
      }
    })().finally(()=>{syncing.current=false;syncPromise.current=null;});

    syncPromise.current=run;

    return run;
  },[joinAgent,setCurrent,showConflict]);

  const scheduleSync=useCallback(()=>{if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void syncNow(),1500);},[syncNow]);

  const update=useCallback((fn:(state:Workspace)=>Workspace)=>{
    if(!dataRef.current||conflictRef.current){if(conflictRef.current)setError('충돌 원고를 확인한 뒤 편집할 수 있습니다.');

return;}

    const data=applyWorkspaceEdit(dataRef.current,fn);setCurrent(data);setStatus('기기에 저장 중');pending.current++;
    const targetNamespace=namespaceRef.current;

    const step=saveQueue.current.then(async()=>{
      if(conflictRef.current||namespaceRef.current!==targetNamespace){pending.current--;

return;}

      try{
        const written=await writeLocal(targetNamespace,data,recordRef.current?.localVersion||0);

        if(namespaceRef.current!==targetNamespace)return;
        recordRef.current=written;channelRef.current?.postMessage({version:written.localVersion});
        setStatus(cloudConfigured?'이 기기에 저장됨, 전송 대기':'이 기기에 저장됨');scheduleSync();
      }catch(e){
        if(namespaceRef.current!==targetNamespace)return;

        if(e instanceof LocalConflict&&e.remote){try{await checkpoint(targetNamespace,dataRef.current!,'다른 창과 충돌, 현재 원고');}catch{setError('충돌 원고를 이력에 저장하지 못했습니다. ZIP으로 보관하세요.');}

showConflict({local:dataRef.current!,remote:e.remote.data},e.remote);}
        else {setError('기기 저장 실패: 저장 공간과 브라우저 설정을 확인하세요.');setStatus('저장 실패, 백업 필요');}
      }finally{pending.current--;}
    });

    // Keep the write queue self-healing so one unexpected failure cannot halt future saves.
    saveQueue.current=step.catch(()=>{});
  },[scheduleSync,setCurrent,showConflict]);

  useEffect(()=>{updateRef.current=update;},[update]);

  const flush=useCallback(async()=>{
    await saveQueue.current;

    const stored=await db.workspaces.get(namespaceRef.current);

    if(conflictRef.current)throw new Error('원고 충돌을 먼저 확인하세요.');

    if(!stored||stored.namespace!==namespaceRef.current||stored.localVersion!==recordRef.current?.localVersion||pending.current||JSON.stringify(stored.data)!==JSON.stringify(dataRef.current))throw new Error('기기 저장이 끝나지 않았습니다. 다시 저장하거나 백업하세요.');
  },[]);

  async function syncedRecord(){
    await flush();await syncNow();await saveQueue.current;
    const row=await db.workspaces.get(namespace);

    if(!cloudId.current||namespace!==namespaceRef.current||conflictRef.current||pending.current||!row||row.dirty||row.pendingRequest||
       row.localVersion!==recordRef.current?.localVersion||JSON.stringify(row.data)!==JSON.stringify(dataRef.current)){
      throw new Error('클라우드에 저장되지 않은 변경이 있습니다. 동기화 후 다시 시도하세요.');
    }

    return row;
  }

  useEffect(()=>{
    let disposed=false,retryId:string|null=null;
    let authSub:{unsubscribe:()=>void}|undefined;

    async function open(uidValue:string|null){
      if(disposed||openedFor.current===uidValue)return;
      openedFor.current=uidValue;retryId=null;
      setLoading(true);setUser(null);cloudId.current=null;setConflict(null);conflictRef.current=null;
      setError('');rejectedSave.current=null;recordRef.current=null;dataRef.current=null;setState(null);setLastExportAt(null);
      const ns=uidValue?`author:${uidValue}`:'preview';namespaceRef.current=ns;setNamespace(ns);
      const cancelled=()=>disposed||openedFor.current!==uidValue;

      if(cloudConfigured?!uidValue:!localPreview){setLoading(false);

        return;
      }

      try{
        let remote:Awaited<ReturnType<typeof fetchCloud>>=null;
        let cached:LocalRecord|undefined;

        if(uidValue){
          const author=await cloud().from('authors').select('user_id').eq('user_id',uidValue).single();

          if(cancelled())return;

          if(author.error||!author.data)throw new Error('이 계정에는 집필실 권한이 없습니다.');
          setUser(uidValue);
          cached=await db.workspaces.get(ns);

          if(cancelled())return;

          try{
            remote=await fetchCloud();

            if(cancelled())return;

            if(!remote)remote=await initializeCloud(cached?.data??seedWorkspace());
          }catch{
            if(cancelled())return;

            if(!cached){retryId=uidValue;throw new Error('클라우드 연결을 확인하세요.');}

            setError('클라우드 연결을 확인하세요.');
          }
        }

        if(cancelled())return;
        const {row,created,changed}=await openLocal(ns,remote,seedWorkspace);

        if(cancelled())return;
        recordRef.current=row;setCurrent(row.data);setLastExportAt(row.lastExportAt);
        cloudId.current=remote?.id??null;

        if(changed){
          const channel=new BroadcastChannel(`orbit:${ns}`);
          channel.postMessage({version:row.localVersion});channel.close();
        }

        if(created)void checkpoint(ns,row.data,'처음 시작').catch(()=>{if(!cancelled())setError('첫 복구 지점을 만들지 못했습니다.');});

        if(!remote){setStatus(uidValue?'클라우드 연결 확인 필요':'이 기기에 저장됨');

          return;
        }

        if(row.dirty){
          setStatus('이 기기에 저장됨, 전송 대기');

          if(row.cloudVersion<remote.version&&row.pendingRequest?.baseVersion!==row.cloudVersion){
            if(!await joinAgent(remote.data,remote.version,row.cloudVersion)&&!cancelled())showConflict({local:row.data,remote:remote.data,remoteCloudVersion:remote.version},row);
          }else scheduleSync();
        }else setStatus('클라우드 동기화됨');
      }catch(e){if(!cancelled()){setError(e instanceof Error?e.message:'원고를 불러오지 못했습니다.');setStatus('클라우드 연결 확인 필요');}}
      finally{if(!cancelled())setLoading(false);}
    }

    const retry=()=>{
      if(!retryId||openedFor.current!==retryId||disposed)return;
      openedFor.current=undefined;void open(retryId);
    };

    window.addEventListener('online',retry);window.addEventListener('focus',retry);

    if(cloudConfigured){
      void cloud().auth.getSession().then(({data})=>open(data.session?.user.id||null));
      authSub=cloud().auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_IN'||event==='SIGNED_OUT')void open(session?.user.id||null);}).data.subscription;
    }else void open(null);

    return()=>{disposed=true;openedFor.current=undefined;authSub?.unsubscribe();
      window.removeEventListener('online',retry);window.removeEventListener('focus',retry);

if(timer.current)clearTimeout(timer.current);};
  },[joinAgent,localPreview,scheduleSync,setCurrent,showConflict]);
  useEffect(()=>{
    if(!state)return;
    const channel=new BroadcastChannel(`orbit:${namespace}`);channelRef.current=channel;
    const blocked=()=>pending.current||conflictRef.current||namespaceRef.current!==namespace||channelRef.current!==channel;

    const adopt=(row:LocalRecord)=>{
      if(blocked()||row.localVersion<(recordRef.current?.localVersion??-1))return;

      if(row.localVersion===recordRef.current?.localVersion){
        if(!row.dirty&&row.cloudVersion>recordRef.current.cloudVersion){
          recordRef.current=row;setStatus('클라우드 동기화됨');
        }

        return;
      }

      recordRef.current=row;setCurrent(row.data);setEpoch(x=>x+1);
      setStatus(!cloudConfigured?'이 기기에 저장됨':row.dirty?'이 기기에 저장됨, 전송 대기':'클라우드 동기화됨');
    };

    channel.onmessage=async()=>{
      if(blocked())return;
      const row=await db.workspaces.get(namespace);

      if(row)adopt(row);
    };

    const onUnload=(e:BeforeUnloadEvent)=>{if(pending.current||conflictRef.current){e.preventDefault();e.returnValue='';}};

    const reconnect=async()=>{
      if(!cloudConfigured||blocked()||syncing.current)return;

      try{
        await saveQueue.current;
        const local=await db.workspaces.get(namespace);

        if(!local||blocked())return;
        adopt(local);

        if(local.dirty&&cloudId.current){void syncNow();

          return;
        }

        const expectedCloudId=cloudId.current,remote=await fetchCloud();

        if(!remote||blocked()||expectedCloudId&&remote.id!==expectedCloudId)return;

        if(!expectedCloudId){
          cloudId.current=remote.id;
          setError(value=>value==='클라우드 연결을 확인하세요.'?'':value);

          if(local.dirty){void syncNow();

            return;
          }

          setStatus('클라우드 동기화됨');
        }

        if(remote.version<=local.cloudVersion)return;

        const refreshed=await db.transaction('rw',db.workspaces,async()=>{
          const latest=await db.workspaces.get(namespace);

          if(!latest||latest.dirty||latest.pendingRequest||blocked()||remote.version<=latest.cloudVersion||latest.localVersion!==local.localVersion)return;
          const next={...latest,data:remote.data,cloudVersion:remote.version,localVersion:latest.localVersion+1};
          await db.workspaces.put(next);

          return next;
        });

        if(refreshed&&!blocked()){adopt(refreshed);channel.postMessage({version:refreshed.localVersion});}
      }catch{/* Keep the local recovery copy on network failure. */}
    };

    window.addEventListener('beforeunload',onUnload);window.addEventListener('online',reconnect);window.addEventListener('focus',reconnect);
    const offline=()=>setStatus('연결 끊김, 이 기기에 저장됨');window.addEventListener('offline',offline);
    let subscription:ReturnType<ReturnType<typeof cloud>['channel']>|null=null;

    if(cloudConfigured&&user)subscription=cloud().channel(`workspace:${user}`).on('postgres_changes',{event:'UPDATE',schema:'public',table:'workspaces',filter:`owner_id=eq.${user}`},()=>void reconnect()).subscribe();
    const syncTimer=setInterval(()=>void (cloudId.current?syncNow():reconnect()),12000);

    return()=>{channel.close();channelRef.current=null;clearInterval(syncTimer);window.removeEventListener('beforeunload',onUnload);window.removeEventListener('online',reconnect);window.removeEventListener('focus',reconnect);window.removeEventListener('offline',offline);

if(subscription)void cloud().removeChannel(subscription);};
  // The workspace changes often; subscriptions depend only on its availability and identity.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[!!state,namespace,user,setCurrent,syncNow]);
  // The interval comes from the settings dialog; changing it restarts the timer without touching sync.
  useEffect(()=>{
    if(!state)return;
    const backupTimer=setInterval(()=>{if(dataRef.current)void checkpoint(namespace,dataRef.current,'자동 복구 지점').catch(()=>setError('자동 복구 지점을 만들지 못했습니다. ZIP 백업을 보관하세요.'));},checkpointMinutes*60*1000);

    return()=>clearInterval(backupTimer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[!!state,namespace,checkpointMinutes]);

  async function restore(data:Workspace){
    await flush();
    const before=dataRef.current!,beforeVersion=recordRef.current?.localVersion,targetNamespace=namespaceRef.current;
    const merged=prepareRestoredWorkspace(before,data);

    const written=await db.transaction('rw',db.workspaces,db.revisions,async()=>{
      const latest=await db.workspaces.get(targetNamespace);

      if(!latest||latest.localVersion!==beforeVersion||conflictRef.current||namespaceRef.current!==targetNamespace||dataRef.current!==before||recordRef.current?.localVersion!==beforeVersion){
        throw new Error('복원 준비 중 원고가 바뀌었습니다. 다시 시도하세요.');
      }

      await db.revisions.add({id:uid(),namespace:targetNamespace,createdAt:new Date().toISOString(),label:'복원 전 원고',data:structuredClone(before)});
      const all=await db.revisions.where('namespace').equals(targetNamespace).sortBy('createdAt');

      if(all.length>50)await db.revisions.bulkDelete(all.slice(0,all.length-50).map(r=>r.id));
      const next:LocalRecord={...latest,data:structuredClone(merged),localVersion:latest.localVersion+1,dirty:true};
      await db.workspaces.put(next);

      return next;
    });

    if(namespaceRef.current!==targetNamespace)return;
    recordRef.current=written;setCurrent(written.data);setEpoch(x=>x+1);
    channelRef.current?.postMessage({version:written.localVersion});
    setStatus(cloudConfigured?'이 기기에 저장됨, 전송 대기':'이 기기에 저장됨');
    scheduleSync();
  }

  async function serverRevisions(){return cloudConfigured&&cloudId.current?cloudRevisions(cloudId.current):[];}

  async function restoreServerRevision(id:string){
    if(!cloudConfigured||!cloudId.current)throw new Error('서버 이력은 로그인한 집필실에서 사용할 수 있습니다.');
    await flush();
    const before=dataRef.current!,beforeVersion=recordRef.current?.localVersion,targetNamespace=namespaceRef.current;
    const revision=await cloudRevision(cloudId.current,id);

    if(conflictRef.current||namespaceRef.current!==targetNamespace||dataRef.current!==before||recordRef.current?.localVersion!==beforeVersion){
      throw new Error('복원 준비 중 원고가 바뀌었습니다. 다시 시도하세요.');
    }

    await restore(revision);
  }

  async function exportBackup(){
    // A recovery export must remain available when local saving or conflict resolution fails.
    await saveQueue.current;
    const current=dataRef.current;

if(!current)throw new Error('원고가 없습니다.');
    let history=await listRevisions(namespace);

    if(conflictRef.current)history=[{id:uid(),namespace,createdAt:new Date().toISOString(),label:'충돌 중, 다른 원고',data:conflictRef.current.remote},...history].slice(0,50);

    if(cloudConfigured){for(const meta of new Map([...current.assets,...history.flatMap(r=>r.data.assets)].map(a=>[a.id,a])).values()){
      if(!(await db.assets.get([namespace,meta.id]))){const {data:blob,error}=await cloud().storage.from('private-assets').download(`${user}/${meta.id}`);

if(error||!blob)throw new Error(`첨부를 내려받지 못했습니다: ${meta.name}`);await db.assets.put({id:meta.id,namespace,blob});}
    }}

    const assets=await db.assets.where('namespace').equals(namespace).toArray();
    const {blob,revisions}=await createBackupArchive(current,history,assets);

    if(conflictRef.current&&!revisions)throw new Error('다른 원고까지 담으면 백업 용량이 100MB를 넘습니다.');
    const date=new Date().toISOString();

try{await db.transaction('rw',db.workspaces,async()=>{const row=await db.workspaces.get(namespace);

if(row)await db.workspaces.put({...row,lastExportAt:date});});}catch{/* The archive is still usable when IndexedDB cannot store the timestamp. */}

setLastExportAt(date);

    return{blob,name:`Orbis-Tertius-전체백업-${new Date().toISOString().slice(0,10)}.zip`,revisions,omitted:history.length-revisions};
  }

  async function importDocuments(bundle:ImportBundle,choices:ImportChoice[],target:{workId:string}|{title:string;form:Work['form']}){
    await flush();const before=dataRef.current!;
    const prepared=prepareImport(before,bundle,choices,target);
    await checkpoint(namespace,before,'외부 문서 가져오기 전');

    for(const asset of prepared.assets){
      if(cloudConfigured){const result=await cloud().storage.from('private-assets').upload(`${user}/${asset.id}`,asset.blob,{contentType:asset.blob.type});

if(result.error)throw new Error('첨부의 클라우드 저장을 완료하지 못했습니다. 원고는 유지됩니다.');}

      await db.assets.put({...asset,namespace});
    }

    await flush();

if(JSON.stringify(dataRef.current)!==JSON.stringify(before))throw new Error('가져오는 동안 원고가 바뀌었습니다. 다시 시도하세요.');
    update(()=>prepared.state);await flush();setEpoch(x=>x+1);

return prepared.workId;
  }

  async function captureBookWork(workId:string){
    await flush();const work=dataRef.current?.works.find(work=>work.id===workId);

    if(!work)throw new Error('작품을 찾지 못했습니다.');

    return structuredClone(work);
  }

  async function exportDocuments(workId:string,documentIds:string[],format:ExportFormat){
    await flush();const current=structuredClone(dataRef.current!);const work=current.works.find(w=>w.id===workId);

if(!work)throw new Error('작품을 찾지 못했습니다.');
    const ids=new Set(work.documents.filter(d=>documentIds.includes(d.id)).flatMap(d=>d.assetIds));const assets:{id:string;blob:Blob}[]=[];

    for(const id of ids){let blob=(await db.assets.get([namespace,id]))?.blob;

      if(!blob&&cloudConfigured){const result=await cloud().storage.from('private-assets').download(`${user}/${id}`);

if(result.error||!result.data)throw new Error('첨부를 내려받지 못했습니다.');blob=result.data;await db.assets.put({id,namespace,blob});}

      if(!blob)throw new Error('첨부를 찾지 못했습니다.');assets.push({id,blob});
    }

return exportInterchange(work,documentIds,current.assets,assets,format);
  }

  async function importBackup(file:File){
    await flush();
    const before=dataRef.current!,beforeVersion=recordRef.current?.localVersion,targetNamespace=namespaceRef.current;
    const parsed=await readBackup(file);

    if(conflictRef.current||namespaceRef.current!==targetNamespace||dataRef.current!==before||recordRef.current?.localVersion!==beforeVersion)throw new Error('복원하는 동안 원고가 바뀌었습니다. 다시 시도하세요.');
    prepareRestoredWorkspace(before,parsed.data);

    for(const asset of parsed.assets){
      const old=await db.assets.get([targetNamespace,asset.id]);

      if(old){const a=new Uint8Array(await old.blob.arrayBuffer());const b=new Uint8Array(await asset.blob.arrayBuffer());

if(a.length!==b.length||a.some((v,i)=>v!==b[i]))throw new Error('기존 첨부와 백업 첨부의 ID가 충돌합니다. 현재 원고는 유지됩니다.');}

      if(cloudConfigured){const path=`${user}/${asset.id}`;const existing=await cloud().storage.from('private-assets').download(path);

if(existing.error){const upload=await cloud().storage.from('private-assets').upload(path,asset.blob,{contentType:asset.blob.type});

if(upload.error)throw new Error('백업 첨부의 클라우드 저장을 완료하지 못했습니다.');}else if(existing.data){const remote=new Uint8Array(await existing.data.arrayBuffer()),backup=new Uint8Array(await asset.blob.arrayBuffer());

if(remote.length!==backup.length||remote.some((v,i)=>v!==backup[i]))throw new Error('클라우드의 기존 첨부와 백업의 내용이 다릅니다. 현재 원고는 유지됩니다.');}}
    }

    await flush();

    if(conflictRef.current||namespaceRef.current!==targetNamespace||dataRef.current!==before||recordRef.current?.localVersion!==beforeVersion)throw new Error('복원하는 동안 원고가 바뀌었습니다. 다시 시도하세요.');
    const merged=prepareRestoredWorkspace(before,parsed.data);

    const written=await db.transaction('rw',db.workspaces,db.assets,db.revisions,async()=>{
      const latest=await db.workspaces.get(targetNamespace);

      if(!latest||latest.localVersion!==beforeVersion||conflictRef.current||namespaceRef.current!==targetNamespace||dataRef.current!==before||recordRef.current?.localVersion!==beforeVersion){
        throw new Error('복원하는 동안 원고가 바뀌었습니다. 다시 시도하세요.');
      }

      for(const asset of parsed.assets)await db.assets.put({...asset,namespace:targetNamespace});

      for(const revision of parsed.revisions)await db.revisions.put({...revision,id:uid(),namespace:targetNamespace,label:`가져온 이력: ${revision.label}`});
      await db.revisions.add({id:uid(),namespace:targetNamespace,createdAt:new Date().toISOString(),label:'백업 복원 전 원고',data:structuredClone(before)});
      const all=await db.revisions.where('namespace').equals(targetNamespace).sortBy('createdAt');

      if(all.length>50)await db.revisions.bulkDelete(all.slice(0,all.length-50).map(r=>r.id));
      const next:LocalRecord={...latest,data:structuredClone(merged),localVersion:latest.localVersion+1,dirty:true};
      await db.workspaces.put(next);

      return next;
    });

    if(namespaceRef.current!==targetNamespace)return;
    recordRef.current=written;setCurrent(written.data);setEpoch(x=>x+1);
    channelRef.current?.postMessage({version:written.localVersion});
    setStatus(cloudConfigured?'이 기기에 저장됨, 전송 대기':'이 기기에 저장됨');
    scheduleSync();
  }

  async function publish(reviewed:Work,sceneIds:string[]){
    const workId=reviewed.id;

    if(!cloudConfigured)await flush();
    const row=cloudConfigured?await syncedRecord():null;
    const snapshot=row?.data??dataRef.current!;
    const work=snapshot.works.find(w=>w.id===workId);

    if(!work||JSON.stringify(work)!==JSON.stringify(reviewed))throw new Error('원고가 바뀌었습니다. 게시 창을 다시 열어 확인하세요.');
    await checkpoint(namespace,snapshot,'게시 전 원고');

    if(namespaceRef.current!==namespace||conflictRef.current||pending.current||row&&recordRef.current?.localVersion!==row.localVersion)throw new Error('원고가 바뀌었습니다. 다시 확인한 뒤 게시하세요.');
    const pub=row?await publishCloud(cloudId.current!,workId,sceneIds,row.cloudVersion):{...makePublication(work,sceneIds),libraryPosition:previewPublicationPosition(previewPositions(snapshot),workId)};

    if(namespaceRef.current!==namespace)throw new Error('원고 계정이 바뀌었습니다.');
    update(state=>{const s=cloudConfigured?state:previewPositions(state);

return {...s,works:s.works.map(w=>w.id===workId?{...w,publications:[...w.publications,pub].slice(-100),activePublicationId:pub.id}:w)};});await flush();

return pub;
  }

  async function unpublish(workId:string){
    await flush();

    if(conflictRef.current)throw new Error('충돌 원고를 확인한 뒤 게시를 철회할 수 있습니다.');

    if(cloudConfigured)await unpublishCloud(workId);
    update(state=>withdrawPublication(state,workId));await flush();
  }

  async function libraryPublications(){return cloudConfigured?authorLibrary():previewPublications(dataRef.current!);}

  async function setLibraryOrder(ids:string[]){
    await flush();

    if(conflictRef.current||!dataRef.current)throw new Error('충돌을 확인한 뒤 서재 순서를 저장하세요.');
    const targetNamespace=namespaceRef.current;

    if(cloudConfigured){const result=await reorderLibrary(ids);

      if(namespaceRef.current!==targetNamespace)throw new Error('계정이 바뀌었습니다. 순서 편집을 다시 열어주세요.');

      return result;
    }

    const next=reorderPreviewLibrary(dataRef.current,ids);update(()=>next);await flush();

return previewPublications(next);
  }

  async function addAsset(workId:string,docId:string,file:File){
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024)throw new Error('PNG, JPEG, WebP 이미지 10MB 이하만 첨부할 수 있습니다.');
    const id=uid();await db.assets.put({id,namespace,blob:file});

    if(cloudConfigured){const {error:uploadError}=await cloud().storage.from('private-assets').upload(`${user}/${id}`,file,{contentType:file.type});

if(uploadError)throw uploadError;}

    const meta:AssetMeta={id,workId,name:file.name,type:assetSchema.shape.type.parse(file.type),size:file.size};
    update(s=>({...s,assets:[...s.assets,meta],works:s.works.map(w=>w.id===workId?{...w,documents:w.documents.map(d=>d.id===docId?{...d,assetIds:[...d.assetIds,id]}:d)}:w)}));
  }

  async function addNoteAsset(noteId:string,file:File){
    await flush();const note=dataRef.current?.notes?.find(n=>n.id===noteId);

    if(!note)throw new Error('노트를 찾지 못했습니다.');

    if((dataRef.current?.assets.length||0)>=2000)throw new Error('작업 공간 첨부는 최대 2,000개입니다.');

    if(note.assetIds.length>=200)throw new Error('노트 첨부는 최대 200개입니다.');

    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024)throw new Error('PNG, JPEG, WebP 이미지 10MB 이하만 첨부할 수 있습니다.');
    const id=uid();await db.assets.put({id,namespace,blob:file});

    if(cloudConfigured){const result=await cloud().storage.from('private-assets').upload(`${user}/${id}`,file,{contentType:file.type});

if(result.error)throw result.error;}

    const meta:AssetMeta={id,noteId,name:file.name,type:assetSchema.shape.type.parse(file.type),size:file.size};

    if(conflictRef.current)throw new Error('원고 충돌을 먼저 확인하세요.');
    update(state=>({...state,assets:[...state.assets,meta],notes:(state.notes||[]).map(n=>n.id===noteId?{...n,assetIds:[...n.assetIds,id],updatedAt:new Date().toISOString()}:n)}));
    await flush();

return id;
  }

  async function copyNoteImages(noteId:string,ids:string[],isCurrent:()=>boolean){
    await flush();
    const before=dataRef.current!,note=before.notes?.find(n=>n.id===noteId);

    if(!note||namespaceRef.current!==namespace||!isCurrent())throw new Error('붙여넣을 노트를 다시 확인하세요.');

    if(note.assetIds.length+ids.length>200||before.assets.length+ids.length>2000)throw new Error('첨부 개수 제한을 초과했습니다.');

    const copies=ids.map(sourceId=>{
      const source=before.assets.find(a=>a.id===sourceId&&a.noteId);

      if(!source)throw new Error('원본 노트의 첨부를 찾지 못했습니다.');

      return {sourceId,id:uid(),source};
    });

    await copyAssetBlobs(copies);

    if(namespaceRef.current!==namespace||conflictRef.current||!isCurrent()||dataRef.current!==before)throw new Error('복사 중 원고가 바뀌었습니다. 다시 붙여넣으세요.');
    const assets=copies.map(({source,id})=>({...source,id,noteId}));
    update(state=>({...state,assets:[...state.assets,...assets],notes:state.notes?.map(n=>n.id===noteId?{...n,assetIds:[...n.assetIds,...assets.map(a=>a.id)]}:n)}));

    return new Map(copies.map(c=>[c.sourceId,c.id]));
  }

  /** 첨부 사본을 같은 사용자 저장소에 복제한다. 노트→작품 복사와 폴더→새 작품이 함께 쓴다. */
  async function copyAssetBlobs(copies:{sourceId:string;id:string}[]){
    for(const copy of copies){
      let blob=(await db.assets.get([namespace,copy.sourceId]))?.blob;

      if(!blob&&cloudConfigured){const result=await cloud().storage.from('private-assets').download(`${user}/${copy.sourceId}`);

if(result.error)throw result.error;blob=result.data||undefined;}

      if(!blob)throw new Error('노트 첨부를 내려받지 못했습니다. 원본 노트는 유지됩니다.');

      if(cloudConfigured){const result=await cloud().storage.from('private-assets').upload(`${user}/${copy.id}`,blob,{contentType:blob.type});

if(result.error)throw result.error;}

      await db.assets.put({id:copy.id,namespace,blob});
    }
  }

  async function importNotes(bundle:ImportBundle,folderTitle:string,spaceId?:string){
    await flush();const before=dataRef.current!;
    const prepared=prepareNoteImport(before,bundle,folderTitle,spaceId);
    await checkpoint(namespace,before,'노트 가져오기 전');

    for(const asset of prepared.assets){
      if(cloudConfigured){const result=await cloud().storage.from('private-assets').upload(`${user}/${asset.id}`,asset.blob,{contentType:asset.blob.type});

if(result.error)throw new Error('첨부의 클라우드 저장을 완료하지 못했습니다. 노트는 유지됩니다.');}

      await db.assets.put({...asset,namespace});
    }

    await flush();

if(JSON.stringify(dataRef.current)!==JSON.stringify(before))throw new Error('가져오는 동안 노트가 바뀌었습니다. 다시 시도하세요.');
    update(()=>prepared.state);await flush();

return {folderId:prepared.folderId,count:prepared.count};
  }

  async function createWorkFromFolder(folderId:string,target:{title:string;form:Work['form']}){
    await flush();const before=structuredClone(dataRef.current!),prepared=prepareFolderWork(before,folderId,target);
    await checkpoint(namespace,before,'노트 폴더로 작품 만들기 전');
    await copyAssetBlobs(prepared.copies);
    await flush();

if(JSON.stringify(dataRef.current)!==JSON.stringify(before))throw new Error('작품을 만드는 동안 노트가 바뀌었습니다. 다시 시도하세요.');
    update(()=>prepared.state);await flush();

return prepared.workId;
  }

  async function copyNote(noteId:string,workId:string,kind:NovelDocument['kind']){
    await flush();const before=structuredClone(dataRef.current!),prepared=prepareNoteCopy(before,noteId,workId,kind);
    await checkpoint(namespace,before,'노트를 작품으로 가져오기 전');
    await copyAssetBlobs(prepared.copies);
    await flush();

if(JSON.stringify(dataRef.current)!==JSON.stringify(before))throw new Error('가져오는 동안 작업이 바뀌었습니다. 다시 시도하세요.');
    update(()=>prepared.state);await flush();

return prepared.docId;
  }

  async function saveTemplate(source:TemplateSource,selected:string[],name:string){
    await flush();const before=structuredClone(dataRef.current!),targetNamespace=namespaceRef.current,prepared=prepareTemplate(before,source,selected,name);
    await copyAssetBlobs(prepared.copies);await flush();

    if(namespaceRef.current!==targetNamespace||JSON.stringify(dataRef.current)!==JSON.stringify(before))throw new Error('저장하는 동안 작업이 바뀌었습니다. 다시 시도하세요.');
    update(()=>prepared.state);await flush();

return prepared.templateId;
  }

  async function applyTemplate(id:string,target:TemplateTarget){
    await flush();const before=structuredClone(dataRef.current!),targetNamespace=namespaceRef.current,prepared=prepareTemplateApplication(before,id,target);
    await checkpoint(namespace,before,'템플릿 적용 전');await copyAssetBlobs(prepared.copies);await flush();

    if(namespaceRef.current!==targetNamespace||JSON.stringify(dataRef.current)!==JSON.stringify(before))throw new Error('만드는 동안 작업이 바뀌었습니다. 다시 시도하세요.');
    update(()=>prepared.state);await flush();

return prepared.documentIds;
  }

  async function deleteTemplate(id:string){
    await flush();const before=structuredClone(dataRef.current!);await checkpoint(namespace,before,'템플릿 삭제 전');await flush();

    if(JSON.stringify(dataRef.current)!==JSON.stringify(before))throw new Error('삭제하는 동안 작업이 바뀌었습니다. 다시 시도하세요.');
    update(state=>removeTemplate(state,id));await flush();
  }

  async function resolve(choice:'local'|'remote'){
    const c=conflictRef.current,target=namespaceRef.current;

    if(!c)return;
    await saveQueue.current;
    await checkpoint(target,c.local,'충돌 해결 전, 기기 원고');
    await checkpoint(target,c.remote,'충돌 해결 전, 다른 원고');

    const result=await db.transaction('rw',db.workspaces,async()=>{
      const row=await db.workspaces.get(target);

      if(!row||namespaceRef.current!==target||conflictRef.current!==c)throw new Error('원고를 다시 확인하세요.');

      if(row.localVersion!==c.localVersion||row.cloudVersion!==c.cloudVersion)return {changed:true,row} as const;

      // Choosing the other local tab already means keeping the stored record, including any in-flight request.
      if(choice==='remote'&&c.remoteCloudVersion===undefined)return {changed:false,row} as const;

      const next:LocalRecord={...row,data:choice==='local'?c.local:c.remote,localVersion:row.localVersion+1,
        cloudVersion:c.remoteCloudVersion??row.cloudVersion,dirty:choice==='local',
        pendingRequest:c.remoteCloudVersion===undefined?row.pendingRequest:undefined};

      await db.workspaces.put(next);

      return {changed:false,row:next} as const;
    });

    if(namespaceRef.current!==target||conflictRef.current!==c)return;
    const {row}=result;

    if(result.changed){
      if(c.remoteCloudVersion!==undefined&&row.cloudVersion===c.cloudVersion){
        recordRef.current=row;setCurrent(row.data);setEpoch(x=>x+1);
        showConflict({local:row.data,remote:c.remote,remoteCloudVersion:c.remoteCloudVersion},row);
      }else showConflict({local:c.local,remote:row.data},row);
      await checkpoint(target,row.data,'충돌 확인 중, 다른 창의 새 원고');
      throw new Error('다른 창에서 원고가 바뀌었습니다. 다시 확인하세요.');
    }

    recordRef.current=row;conflictRef.current=null;setConflict(null);setCurrent(row.data);setEpoch(x=>x+1);
    channelRef.current?.postMessage({version:row.localVersion});
    setStatus(!cloudConfigured?'이 기기에 저장됨':row.dirty?'이 기기에 저장됨, 전송 대기':'클라우드 동기화됨');

    if(row.dirty)scheduleSync();
  }

  async function trashNote(noteId:string){
    await flush();update(state=>moveNoteToTrash(state,noteId));await flush();
  }

  async function trashDocument(workId:string,docId:string){
    await flush();const before=dataRef.current!,next=moveDocumentToTrash(before,workId,docId);
    const index=before.works.find(w=>w.id===workId)!.documents.findIndex(d=>d.id===docId),documents=next.works.find(w=>w.id===workId)!.documents;
    update(()=>next);await flush();

return documents[Math.min(index,documents.length-1)].id;
  }

  async function trashDocumentFolder(workId:string,folderId:string){
    await flush();const before=dataRef.current!,targetNamespace=namespaceRef.current;
    const next=moveDocumentFolderToTrash(before,workId,folderId);
    await checkpoint(targetNamespace,before,'폴더 전체 삭제 전');

    if(conflictRef.current||namespaceRef.current!==targetNamespace||dataRef.current!==before)throw new Error('삭제 준비 중 작업이 바뀌었습니다. 다시 시도하세요.');
    update(()=>next);await flush();

return next.works.find(w=>w.id===workId)!.documents[0].id;
  }

  async function trashNoteFolder(folderId:string){
    await flush();const before=dataRef.current!,targetNamespace=namespaceRef.current;
    const next=moveNoteFolderToTrash(before,folderId);
    await checkpoint(targetNamespace,before,'노트 폴더 전체 삭제 전');

    if(conflictRef.current||namespaceRef.current!==targetNamespace||dataRef.current!==before)throw new Error('삭제 준비 중 작업이 바뀌었습니다. 다시 시도하세요.');
    update(()=>next);await flush();
  }

  // A work in the trash must not stay in the public library, so its edition is withdrawn first. On a server without
  // that function this stops before the workspace changes, which also keeps the save from tripping the older trash guard.
  async function trashWork(workId:string){
    await flush();

    if(conflictRef.current)throw new Error('충돌 원고를 확인한 뒤 작품을 옮길 수 있습니다.');
    // Dry run: refuse the last or a missing work before the server withdraws anything.
    moveWorkToTrash(dataRef.current!,workId);

    if(cloudConfigured)await unpublishCloud(workId);
    update(state=>moveWorkToTrash(state,workId));await flush();
  }

  async function restoreTrash(id:string){
    await flush();update(state=>restoreTrashItem(state,id));await flush();
  }

  async function purgeTrash(ids:string[]){
    await flush();const before=dataRef.current!,targetNamespace=namespaceRef.current;
    const next=purgeTrashItems(before,ids);
    await checkpoint(targetNamespace,before,'휴지통 영구 삭제 전');

    if(conflictRef.current||namespaceRef.current!==targetNamespace||dataRef.current!==before)throw new Error('삭제 준비 중 작업이 바뀌었습니다. 다시 시도하세요.');
    update(()=>next);await flush();
  }

  const refreshCloud=useCallback(async()=>{
    if(!cloudConfigured)return;
    const target=namespaceRef.current,expectedCloudId=cloudId.current;await saveQueue.current;
    const before=await db.workspaces.get(target);

    if(!before||before.dirty||conflictRef.current)throw new Error('미전송 원고와 충돌을 먼저 확인하세요.');
    const remote=await fetchCloud();

    if(!remote||remote.id!==expectedCloudId||namespaceRef.current!==target)throw new Error('원고 계정이 바뀌었습니다.');
    await saveQueue.current;
    let refreshed:LocalRecord|null=null;
    await db.transaction('rw',db.workspaces,async()=>{
      const latest=await db.workspaces.get(target);

      if(!latest||latest.dirty||pending.current||conflictRef.current||namespaceRef.current!==target)throw new Error('편집 중인 원고를 보존했습니다. 동기화 상태를 확인하세요.');

      if(remote.version<=latest.cloudVersion)return;

      if(latest.localVersion!==before.localVersion)throw new Error('기기 원고가 바뀌었습니다. 다시 확인하세요.');
      const next={...latest,data:remote.data,cloudVersion:remote.version,localVersion:latest.localVersion+1};await db.workspaces.put(next);refreshed=next;
    });

    if(refreshed&&namespaceRef.current===target&&!pending.current&&!conflictRef.current){recordRef.current=refreshed;setCurrent(remote.data);setEpoch(value=>value+1);setStatus('클라우드 동기화됨');channelRef.current?.postMessage({changed:true});}
  },[setCurrent]);

  return <Context.Provider value={{state,namespace,loading,status,error,conflict,user,canUse,epoch,viewKey:id=>`${id}-${epoch}-${joined[id]||0}`,lastExportAt,update,
    snapshot:async(label)=>{await flush();await checkpoint(namespace,dataRef.current!,label);},revisions:()=>listRevisions(namespace),restore,serverRevisions,restoreServerRevision,exportBackup,importBackup,importDocuments,exportDocuments,captureBookWork,publish,unpublish,addAsset,addNoteAsset,copyNoteImages,importNotes,createWorkFromFolder,copyNote,trashNote,trashDocument,trashDocumentFolder,trashNoteFolder,trashWork,restoreTrash,purgeTrash,resolve,saveTemplate,applyTemplate,deleteTemplate,
    libraryPublications,setLibraryOrder,
    login:async(email,password)=>{const {error}=await cloud().auth.signInWithPassword({email,password});

if(error)throw error;},
    logout:async()=>{await flush();await syncNow();await flush();const {error}=await cloud().auth.signOut({scope:'local'});

if(error){const message='서버 로그아웃을 확인하지 못했습니다.';setError(message);throw new Error(message,{cause:error});}

setError('');syncError.current=null;},flush,syncedRecord,syncNow,refreshCloud,clearError:()=>setError('')}}>{children}</Context.Provider>;
}
