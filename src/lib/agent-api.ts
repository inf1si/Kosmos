import { z } from 'zod';
import { start } from 'workflow/api';
import { HookConflictError } from 'workflow/errors';
import { writerClient } from './server-auth';
import { sameOriginCredentialRequest } from './ai-credential-handler';
import { readLimitedJson,readLimitedBytes,BodyLimitError } from './http';
import { TRANSCRIBE_MAX_BYTES,transcribeAvailable,transcribeFile,transcribeType } from './agent-transcribe';
import { providerSettingsStatus,requestProviderConfig } from './ai-credentials';
import { providerConfig } from './ai-provider';
import { reasoningChoice,reasoningLevels,reasoningEvent } from './ai-reasoning';
import { workspaceSchema } from './model';
import { agentAdmin,agentSessionHistory,readAgentSession,readAgentRun,commitAgentChanges,readAgentWiki } from './agent-server';
import { agentSessionInputSchema,agentMessageInputSchema,agentDocuments,agentLibrary,agentHash,captureAgentScope,agentSessionSchema,agentModeSchema,agentRunView,agentDiff,agentCommitSchema,agentMemoryEditSchema,agentBranchInputSchema,agentBranchMemory,agentImportBatchSchema,agentImportRows,agentScopeSchema } from './writing-agent';
import { runWritingAgent } from './agent-workflow';
import { wikiDocuments,wikiMissing,wikiReadableKeys,wikiRoleInputSchema,wikiRolesSchema,wikiScopeKey,wikiView,wikiImportRows } from './agent-wiki';

const json=<T,>(value:T,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});

/** Web research is a tool the agent picks for itself whenever the Gemini search connection exists. */
const webAvailable=()=>!!providerConfig('gemini',process.env,process.env.VERTEX_SEARCH_MODEL);

async function exportAgentRows(table:'agent_sessions'|'agent_runs'|'agent_memories'|'agent_wiki_pages'|'agent_wiki_scopes',owner:string){
  const rows=[];

  for(let offset=0;;offset+=100){
    const result=await agentAdmin().from(table).select('*').eq('owner_id',owner).order(table==='agent_wiki_scopes'?'scope_key':'id').range(offset,offset+99);

    // Before the wiki migration has run there is no wiki to export.
    if(table.startsWith('agent_wiki')&&wikiMissing(result.error))return [];

    if(result.error)throw new Error('AI 자료를 내보내지 못했습니다.');
    const page=z.array(z.json()).parse(result.data);rows.push(...page);

if(page.length<100)return rows;
  }
}

async function dispatch(id:string){
  let workflow:string;

  try{workflow=(await start(runWritingAgent,[id],{experimental_hook:{token:`writing-agent:${id}`,experimental_minRetention:'30 days'}})).runId;}
  catch(e){if(HookConflictError.is(e)&&e.conflictingRunId)workflow=e.conflictingRunId;else return false;}

  const saved=await agentAdmin().from('agent_runs').update({workflow_id:workflow}).eq('id',id).eq('status','queued');

  return !saved.error;
}

export async function writingAgentAPI(request:Request,path:string[]){
  try{
    const auth=await writerClient(request);

    if(!auth)return json({error:'작가 로그인이 필요합니다.'},401);

    if(request.method!=='GET'&&!sameOriginCredentialRequest(request))return json({error:'같은 사이트에서 작업 대화를 사용하세요.'},403);

    // 노트 가져오기 sends a PDF a few pages at a time; the text comes back and nothing is kept on the server.
    if(path[0]==='transcribe'&&path.length===1&&request.method==='POST'){
      if(!transcribeAvailable())return json({error:'Vertex AI Gemini 연결이 없어 PDF 글자를 읽을 수 없습니다.'},503);
      const bytes=await readLimitedBytes(request,TRANSCRIBE_MAX_BYTES),type=transcribeType(bytes);

      if(!type)return json({error:'PDF 또는 PNG, JPEG, WebP 파일만 읽을 수 있습니다.'},415);
      const result=await transcribeFile(bytes,type);

      return json({text:result.text,truncated:result.truncated});
    }

    if(!process.env.SUPABASE_SERVICE_ROLE_KEY)return json({error:'작업 대화의 서버 저장 연결이 필요합니다.'},503);
    const db=agentAdmin(),method=request.method;

    if(path[0]==='sessions'&&path.length===1){
      if(method==='GET'){
        const list=await exportAgentRows('agent_sessions',auth.userId);

        const providers=providerSettingsStatus(request,auth.userId).providers;

        return json({sessions:z.array(agentSessionSchema).parse(list).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)),providers,webAvailable:webAvailable()});
      }

      if(method==='POST'){
        const input=agentSessionInputSchema.parse(await readLimitedJson(request,1024*1024));

if(input.provider==='openai')return json({error:'Vertex AI의 Gemini 또는 Claude를 선택하세요.'},400);const row=await auth.client.from('workspaces').select('id,payload').eq('owner_id',auth.userId).single();

        if(row.error)return json({error:'원고를 찾지 못했습니다.'},403);
        captureAgentScope(workspaceSchema.parse(row.data.payload),input.scope);
        const old=await db.from('agent_sessions').select('*').eq('id',input.id).maybeSingle();

        if(old.data){if(old.data.owner_id!==auth.userId)return json({error:'사용할 수 없는 대화 ID입니다.'},409);

return json({session:agentSessionSchema.parse(old.data)});}

        const saved=await db.from('agent_sessions').insert({...input,web:true,owner_id:auth.userId,workspace_id:row.data.id}).select('*').single();

        if(saved.error)throw new Error('작업 대화를 만들지 못했습니다.');

        return json({session:agentSessionSchema.parse(saved.data)},201);
      }
    }

    if(path[0]==='sessions'&&path[1]&&z.uuid().safeParse(path[1]).success){
      const session=await readAgentSession(path[1],auth.userId);

      if(path.length===2&&method==='GET'){
        const history=await agentSessionHistory(session.id,auth.userId),queued=history.runs.find(r=>r.status==='queued'&&!r.workflow_id);

        if(queued)await dispatch(queued.id);

        return json({session,runs:history.runs,memories:history.memories});
      }

      if(path.length===2&&method==='PATCH'){
        const input=z.object({mode:agentModeSchema.optional(),provider:agentSessionInputSchema.shape.provider.optional(),web:z.boolean().optional(),title:z.string().trim().min(1).max(300).optional()}).strict().parse(await readLimitedJson(request,8192));

        if(input.provider==='openai')return json({error:'Vertex AI의 Gemini 또는 Claude를 선택하세요.'},400);
        const result=await db.from('agent_sessions').update({...input,updated_at:new Date().toISOString()}).eq('id',session.id).eq('owner_id',auth.userId).select('*').single();

        if(result.error)throw new Error('대화 설정을 저장하지 못했습니다.');

        return json({session:agentSessionSchema.parse(result.data)});
      }

      // Deleting a conversation removes its runs, input snapshots and memories; applied changes stay in the manuscript.
      if(path.length===2&&method==='DELETE'){
        const busy=await db.from('agent_runs').select('id').eq('session_id',session.id).eq('owner_id',auth.userId).in('status',['queued','running']).limit(1);

        if(busy.error)throw new Error('대화를 지우지 못했습니다.');

        if(busy.data.length)return json({error:'진행 중인 작업을 중단한 뒤 지우세요.'},409);
        const result=await db.from('agent_sessions').delete().eq('id',session.id).eq('owner_id',auth.userId);

        if(result.error)throw new Error('대화를 지우지 못했습니다.');

        return json({deleted:true});
      }

      // A branch keeps the scope and settings, copies the memories, and starts from the conversation up to the chosen request.
      if(path.length===3&&path[2]==='branch'&&method==='POST'){
        const input=agentBranchInputSchema.parse(await readLimitedJson(request,8192));
        const old=await db.from('agent_sessions').select('*').eq('id',input.id).maybeSingle();

        if(old.data){if(old.data.owner_id!==auth.userId)return json({error:'사용할 수 없는 대화 ID입니다.'},409);

return json({session:agentSessionSchema.parse(old.data)});}

        const history=await agentSessionHistory(session.id,auth.userId),record=agentBranchMemory(session.title,history.runs,input.from),now=new Date().toISOString();
        const saved=await db.from('agent_sessions').insert({id:input.id,owner_id:auth.userId,workspace_id:session.workspace_id,title:`${session.title.slice(0,290)} (분기)`,scope:session.scope,mode:session.mode,provider:session.provider,web:session.web}).select('*').single();

        if(saved.error)throw new Error('대화를 나누지 못했습니다.');
        const copied=await db.from('agent_memories').insert([{id:crypto.randomUUID(),session_id:input.id,owner_id:auth.userId,...record,sources:[],updated_at:now},...history.memories.map(memory=>({id:crypto.randomUUID(),session_id:input.id,owner_id:auth.userId,title:memory.title,content:memory.content,sources:memory.sources,updated_at:memory.updated_at}))]);

        if(copied.error){await db.from('agent_sessions').delete().eq('id',input.id).eq('owner_id',auth.userId);throw new Error('대화를 나누지 못했습니다.');}

        return json({session:agentSessionSchema.parse(saved.data)},201);
      }

      if(path.length===3&&path[2]==='messages'&&method==='POST'){
        const input=agentMessageInputSchema.parse(await readLimitedJson(request,4*1024*1024));
        const duplicate=await db.from('agent_runs').select('*').eq('id',input.id).maybeSingle();

        if(duplicate.data){if(duplicate.data.owner_id!==auth.userId||duplicate.data.session_id!==session.id||duplicate.data.message!==input.message)return json({error:'이미 사용한 요청 ID입니다.'},409);

return json({run:agentRunView(await readAgentRun(input.id))});}

        const config=requestProviderConfig(request,session.provider,auth.userId,process.env,input.model);

        if(!config)return json({error:'Vertex AI의 Gemini, Claude 모델과 서버 인증을 설정하세요.'},503);

        if(input.mode!==session.mode||input.provider!==session.provider)return json({error:'대화 설정이 바뀌었습니다. 확인 후 다시 보내세요.'},409);
        const workspace=await auth.client.from('workspaces').select('id,payload').eq('id',session.workspace_id).eq('owner_id',auth.userId).single();

        if(workspace.error)return json({error:'원고를 읽지 못했습니다.'},403);
        const payload=workspaceSchema.parse(workspace.data.payload);let snapshot=captureAgentScope(payload,session.scope);const hash=await agentHash(snapshot);
        const history=await agentSessionHistory(session.id,auth.userId),last=history.runs.at(-1);
        let operations=last?.status==='completed'&&last.applied_version===null&&!last.reverted&&last.base_hash===hash?last.operations:[];

        if(session.mode==='discuss')operations=[];

        if(operations.length)snapshot=(await readAgentRun(last!.id)).snapshot;
        // Validate pointed sources and check other sessions before steering the current run.
        const active=await db.from('agent_runs').select('id').eq('owner_id',auth.userId).neq('session_id',session.id).in('status',['queued','running']).limit(1);

        if(active.error)throw new Error('진행 중인 작업을 확인하지 못했습니다.');

        if(active.data?.length)return json({error:'다른 대화의 작업이 진행 중입니다. 완료하거나 중단한 뒤 보내세요.'},409);
        // The document open behind the dialog and the chosen thinking level are kept as the run's first work-log entries.
        const focus=input.focusId?agentDocuments(snapshot).find(d=>d.id===input.focusId):undefined;
        const level=reasoningChoice(input.reasoning,reasoningLevels(config.provider,config.model,true));
        // Documents the writer pointed at with @ may sit in the scope or anywhere else in the workspace; the agent is told to read them first.
        const wanted=[...new Set(input.sourceIds||[])],known=wanted.length?[...agentDocuments(snapshot),...agentLibrary(payload,session.scope)]:[],pointed=wanted.map(id=>known.find(d=>d.id===id));

        if(pointed.some(d=>!d))return json({error:'가리킨 자료를 찾지 못했습니다. 휴지통에 있거나 지워진 문서일 수 있습니다.'},400);
        // A new user message steers the current session. Other sessions keep their own running job.
        const stopped=await db.from('agent_runs').update({status:'cancelled',updated_at:new Date().toISOString()}).eq('session_id',session.id).eq('owner_id',auth.userId).in('status',['queued','running']);

        if(stopped.error)throw new Error('진행 중인 작업을 전환하지 못했습니다.');
        const events=[...focus?[{id:'focus',title:'열어 둔 문서',sources:[{id:focus.id,title:focus.title}]}]:[],...pointed.length?[{id:'pointed',title:'가리킨 자료',sources:pointed.map(d=>({id:d!.id,title:d!.title}))}]:[],...input.previous?.length?[{id:'previous',title:'이어 온 AI 대화',detail:input.previous.map(m=>`${m.role==='user'?'작가':'AI'}: ${m.text}`).join('\n\n').slice(-8000)}]:[],...level!=='auto'?[reasoningEvent(level)]:[]];
        const saved=await db.from('agent_runs').insert({id:input.id,session_id:session.id,owner_id:auth.userId,workspace_id:session.workspace_id,message:input.message,provider:config.provider,model:config.model,mode:session.mode,web:webAvailable(),snapshot,base_hash:hash,operations,...events.length&&{events}}).select('*').single();

        if(saved.error)throw new Error('작업 요청을 보관하지 못했습니다.');
        await db.from('agent_sessions').update({updated_at:new Date().toISOString()}).eq('id',session.id).eq('owner_id',auth.userId);
        const dispatched=await dispatch(input.id);

        return json({run:agentRunView(await readAgentRun(input.id)),dispatched},202);
      }
    }

    if(path[0]==='runs'&&path[1]&&z.uuid().safeParse(path[1]).success){
      const run=await readAgentRun(path[1]);

      if(run.owner_id!==auth.userId)return json({error:'작업을 찾지 못했습니다.'},404);

      if(path.length===2&&method==='GET')return json({run:agentRunView(run)});

      if(path.length===3&&path[2]==='changes'&&method==='GET')return json(agentDiff(run.snapshot,run.operations));

      if(path.length===3&&path[2]==='cancel'&&method==='POST'){
        const result=await db.from('agent_runs').update({status:'cancelled',updated_at:new Date().toISOString()}).eq('id',run.id).eq('owner_id',auth.userId).in('status',['queued','running']);

        if(result.error)throw new Error('작업을 중단하지 못했습니다.');

        return json({cancelled:true});
      }
    }

    if(path[0]==='changes'&&path.length===3&&path[1]&&z.uuid().safeParse(path[1]).success&&method==='POST'){
      const run=await readAgentRun(path[1]);

      if(run.owner_id!==auth.userId)return json({error:'작업을 찾지 못했습니다.'},404);

      if(path[2]==='discard'&&run.applied_version===null&&!['queued','running'].includes(run.status)){
        const result=await db.from('agent_runs').update({reverted:true}).eq('id',run.id).eq('owner_id',auth.userId).is('applied_version',null).in('status',['completed','failed','cancelled']).select('id').maybeSingle();

        if(result.error||!result.data)throw new Error('이미 반영되었거나 진행 중인 변경입니다. 다시 확인하세요.');

        return json({discarded:true});
      }

      if(path[2]==='apply'||path[2]==='revert'){
        if(run.status!=='completed')return json({error:'완료된 작업의 변경만 반영하거나 되돌릴 수 있습니다.'},409);

        if(path[2]==='apply'){
          const later=await db.from('agent_runs').select('id').eq('session_id',run.session_id).eq('status','completed').gt('created_at',run.created_at).neq('operations','[]').eq('reverted',false).limit(1);

          if(later.error)throw new Error('이어진 대화의 최신 변경을 확인하지 못했습니다.');

          if(later.data?.length)return json({error:'이어진 대화의 최신 변경을 확인하세요.'},409);
        }

        return json(await commitAgentChanges(run.id,auth.userId,path[2]==='revert'));
      }
    }

    // A browser with unsent edits asks whether the newer cloud version is one agent commit it can join without a conflict.
    if(path[0]==='commits'&&path.length===2&&method==='GET'){
      const found=await db.from('agent_runs').select('id').eq('owner_id',auth.userId).eq('applied_version',z.coerce.number().int().positive().parse(path[1])).eq('reverted',false).limit(2);

      if(found.error)throw new Error('반영된 작업을 확인하지 못했습니다.');
      const ids=z.array(z.object({id:z.uuid()})).parse(found.data);

      if(ids.length!==1)return json({commit:null});
      const run=await readAgentRun(ids[0].id);

      return json({commit:agentCommitSchema.parse({workspace_id:run.workspace_id,scope:run.snapshot.scope,base_hash:run.base_hash,applied_hash:run.applied_hash,applied_version:run.applied_version})});
    }

    // The wiki view of the panel: the pages a run in this scope reads, each with whether its sources changed since.
    if(path[0]==='wiki'&&path.length===1&&method==='GET'){
      const scope=agentScopeSchema.parse(JSON.parse(new URL(request.url).searchParams.get('scope')||'null'));
      const row=await auth.client.from('workspaces').select('payload').eq('owner_id',auth.userId).single();

      if(row.error)return json({error:'원고를 찾지 못했습니다.'},403);
      const wiki=await readAgentWiki(auth.userId,wikiReadableKeys(scope)),docs=wikiDocuments(workspaceSchema.parse(row.data.payload));

      return json({available:wiki.available,pages:wiki.pages.map(page=>wikiView(page,docs)),roles:wiki.roles});
    }

    if(path[0]==='wiki'&&path.length===2&&method==='DELETE'){
      const result=await db.from('agent_wiki_pages').delete().eq('id',z.uuid().parse(path[1])).eq('owner_id',auth.userId);

      if(result.error)throw new Error('위키 페이지를 지우지 못했습니다.');

      return json({deleted:true});
    }

    // A role belongs to the wiki scope the writer set it in; a document in the common notes keeps its role in every work.
    if(path[0]==='wiki'&&path[1]==='roles'&&path.length===2&&method==='POST'){
      const input=wikiRoleInputSchema.parse(await readLimitedJson(request,8192)),key=wikiScopeKey(input.scope);
      const old=await db.from('agent_wiki_scopes').select('source_roles').eq('owner_id',auth.userId).eq('scope_key',key).maybeSingle();

      if(wikiMissing(old.error))return json({error:'위키 저장소가 아직 준비되지 않았습니다.'},503);

      if(old.error)throw new Error('자료 역할을 저장하지 못했습니다.');
      const roles={...wikiRolesSchema.parse(old.data?.source_roles||{})};

      if(input.role)roles[input.id]=input.role;else delete roles[input.id];
      const saved=await db.from('agent_wiki_scopes').upsert({owner_id:auth.userId,scope_key:key,source_roles:roles,updated_at:new Date().toISOString()},{onConflict:'owner_id,scope_key'});

      if(saved.error)throw new Error('자료 역할을 저장하지 못했습니다.');

      return json({roles});
    }

    if(path[0]==='memories'&&path.length===2&&method==='PATCH'){
      const input=agentMemoryEditSchema.parse(await readLimitedJson(request,64*1024));
      const result=await db.from('agent_memories').update({...input,updated_at:new Date().toISOString()}).eq('id',z.uuid().parse(path[1])).eq('owner_id',auth.userId).select('id');

      if(result.error||!result.data.length)throw new Error('기억을 고치지 못했습니다.');

      return json({saved:true});
    }

    if(path[0]==='memories'&&path[1]&&path[2]==='forget'&&method==='POST'){
      const result=await db.from('agent_memories').delete().eq('id',z.uuid().parse(path[1])).eq('owner_id',auth.userId);

      if(result.error)throw new Error('기억을 지우지 못했습니다.');

      return json({forgotten:true});
    }

    // An export file comes back in batches small enough for one request. Rows that exist already are skipped, never overwritten.
    if(path[0]==='import'&&path.length===1&&method==='POST'){
      const batch=agentImportBatchSchema.parse(await readLimitedJson(request,4*1024*1024));
      const workspace=await auth.client.from('workspaces').select('id').eq('owner_id',auth.userId).single();

      if(workspace.error)return json({error:'원고를 찾지 못했습니다.'},403);
      const rows=agentImportRows(batch,auth.userId,z.uuid().parse(workspace.data.id));

      const insert=async(table:'agent_sessions'|'agent_runs'|'agent_memories'|'agent_wiki_pages'|'agent_wiki_scopes',values:object[])=>{
        if(!values.length)return 0;
        const result=await db.from(table).upsert(values,{onConflict:table==='agent_wiki_scopes'?'owner_id,scope_key':'id',ignoreDuplicates:true}).select('owner_id');

        // Without the wiki migration the wiki rows are counted as skipped.
        if(table.startsWith('agent_wiki')&&wikiMissing(result.error))return 0;

        if(result.error)throw new Error('AI 자료를 가져오지 못했습니다.');

        return result.data.length;
      };

      // Runs and memories join only conversations of this account, whether imported now or before.
      const sessionIds=[...new Set([...rows.runs,...rows.memories].map(row=>row.session_id))];
      const sessions=await insert('agent_sessions',rows.sessions);
      const mine=new Set<string>();

      for(let i=0;i<sessionIds.length;i+=150){
        const owned=await db.from('agent_sessions').select('id').eq('owner_id',auth.userId).in('id',sessionIds.slice(i,i+150));

        if(owned.error)throw new Error('AI 자료를 가져오지 못했습니다.');

        for(const row of z.array(z.object({id:z.uuid()})).parse(owned.data))mine.add(row.id);
      }

      const runs=await insert('agent_runs',rows.runs.filter(row=>mine.has(row.session_id)));
      const memories=await insert('agent_memories',rows.memories.filter(row=>mine.has(row.session_id)));
      // Wiki pages and source roles belong to the account, not to one conversation.
      const wikiRows=wikiImportRows(batch,auth.userId,z.uuid().parse(workspace.data.id));
      const wiki=await insert('agent_wiki_pages',wikiRows.pages),roles=await insert('agent_wiki_scopes',wikiRows.scopes);
      const offered=batch.sessions.length+batch.runs.length+batch.memories.length+batch.wikiPages.length+batch.wikiScopes.length;

      return json({sessions,runs,memories,wiki,skipped:offered-sessions-runs-memories-wiki-roles});
    }

    if(path[0]==='export'&&path.length===1&&method==='GET'){
      const [sessions,runs,memories,wikiPages,wikiScopes]=await Promise.all([exportAgentRows('agent_sessions',auth.userId),exportAgentRows('agent_runs',auth.userId),exportAgentRows('agent_memories',auth.userId),exportAgentRows('agent_wiki_pages',auth.userId),exportAgentRows('agent_wiki_scopes',auth.userId)]);

      return json({format:'orbis-writing-agent',version:1,exportedAt:new Date().toISOString(),sessions,runs,memories,wikiPages,wikiScopes});
    }

    return json({error:'지원하지 않는 작업입니다.'},404);
  }catch(e){
    if(e instanceof z.ZodError||e instanceof SyntaxError)return json({error:'작업 요청의 형식을 확인하세요.'},400);

    if(e instanceof BodyLimitError)return json({error:'요청이 너무 큽니다.'},413);

    return json({error:e instanceof Error?e.message:'작업을 처리하지 못했습니다.'},409);
  }
}
