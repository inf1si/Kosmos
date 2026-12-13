import Dexie, { type Table } from 'dexie';
import type { LocalRecord, Revision, Workspace } from './model';

export type StoredAsset={id:string;namespace:string;blob:Blob};

class StudioDatabase extends Dexie {
  workspaces!:Table<LocalRecord,string>;
  revisions!:Table<Revision,string>;
  assets!:Table<StoredAsset,[string,string]>;
  constructor(){super('orbit-novel-studio-v1');this.version(1).stores({workspaces:'namespace',revisions:'id,namespace,createdAt',assets:'[namespace+id],namespace,id'});}
}

export const db=new StudioDatabase();

export class LocalConflict extends Error {constructor(public remote:LocalRecord){super('다른 창에서 원고가 변경되었습니다.');}}

export async function writeLocal(namespace:string,data:Workspace,baseVersion:number):Promise<LocalRecord>{
  return db.transaction('rw',db.workspaces,async()=>{
    const old=await db.workspaces.get(namespace);

    if(old&&old.localVersion!==baseVersion)throw new LocalConflict(old);
    const next:LocalRecord={namespace,data:structuredClone(data),localVersion:baseVersion+1,cloudVersion:old?.cloudVersion||0,dirty:true,lastExportAt:old?.lastExportAt||null,pendingRequest:old?.pendingRequest};
    await db.workspaces.put(next);

return next;
  });
}

export async function checkpoint(namespace:string,data:Workspace,label:string){
  const row:Revision={id:crypto.randomUUID(),namespace,data:structuredClone(data),createdAt:new Date().toISOString(),label};
  await db.revisions.add(row);
  const rows=await db.revisions.where('namespace').equals(namespace).sortBy('createdAt');

  if(rows.length>50)await db.revisions.bulkDelete(rows.slice(0,rows.length-50).map(r=>r.id));

  return row;
}

export async function listRevisions(namespace:string){return (await db.revisions.where('namespace').equals(namespace).sortBy('createdAt')).reverse();}

/** Read again under the write lock: a second tab may have saved while the server was responding. */
export async function openLocal(namespace:string,remote:{data:Workspace;version:number}|null,initial:()=>Workspace){
  return db.transaction('rw',db.workspaces,async()=>{
    const latest=await db.workspaces.get(namespace);

    if(!latest){
      const row:LocalRecord={namespace,data:remote?.data??initial(),localVersion:0,cloudVersion:remote?.version??0,dirty:false,lastExportAt:null};
      await db.workspaces.add(row);

      return {row,created:true,changed:false};
    }

    if(!remote||latest.dirty||latest.pendingRequest||latest.cloudVersion>remote.version||
       (latest.cloudVersion===remote.version&&JSON.stringify(latest.data)===JSON.stringify(remote.data))){
      return {row:latest,created:false,changed:false};
    }

    const row={...latest,data:remote.data,cloudVersion:remote.version,localVersion:latest.localVersion+1};
    await db.workspaces.put(row);

    return {row,created:false,changed:true};
  });
}
