import { WorkflowAgent } from '@ai-sdk/workflow';
import { isStepCount,type ModelMessage } from 'ai';
import { FatalError,getWorkflowMetadata } from 'workflow';
import { writingAgentTools } from './agent-tools';
import { agentLanguageModel } from './agent-language-model';
import { agentContext,agentDocuments,agentLibraryMap,agentLiveIds,agentMap,agentOverlay } from './writing-agent';
import { buildAgentInstructions } from './agent-instructions';
import { agentRunRecord,agentStepSettings } from './agent-context';
import { activePromptPreset } from './ai-prompt-presets';
import { eventReasoning } from './ai-reasoning';
import { agentWorkspace,agentAdmin,readAgentRun,agentSessionHistory,commitAgentChanges,readAgentWiki } from './agent-server';
import { meaningAvailable } from './agent-meaning-server';
import { transcribeAvailable } from './agent-transcribe';
import { wikiDocuments,wikiIndex,wikiReadableKeys,wikiRoleHints,wikiView } from './agent-wiki';

async function prepareAgentRun(id:string,workflow:string){
  'use step';
  const db=agentAdmin(),claim=await db.rpc('agent_claim_run',{p_id:id,p_workflow:workflow});

  if(claim.error||!claim.data){await db.from('agent_runs').update({status:'failed',error:'다른 작업이 진행 중이거나 실행 권한이 바뀌었습니다.'}).eq('id',id).eq('status','queued');throw new FatalError('이미 진행 중이거나 중단된 작업입니다.');}

  const run=await readAgentRun(id,workflow),history=await agentSessionHistory(run.session_id,run.owner_id);
  const {state}=await agentWorkspace(run);
  const context=agentContext(history.runs.filter(r=>r.created_at<run.created_at),history.memories,agentLiveIds(state),Number(process.env.AGENT_HISTORY_CHARACTERS)||60000);

  // The app appends what each past run changed, so the next turn knows which documents moved and whether they were applied.
  const messages:ModelMessage[]=context.runs.flatMap(r=>{const answer=[r.answer,agentRunRecord(r)].filter(Boolean).join('\n\n');

return [{role:'user' as const,content:r.message},...answer?[{role:'assistant' as const,content:answer}]:[]];});

  messages.push({role:'user',content:run.message});

  const focus=run.events.find(e=>e.id==='focus')?.sources?.[0],pointed=run.events.find(e=>e.id==='pointed')?.sources||[];
  // The open document's opening travels with the instructions, so a question about "이 장면" needs no read first.
  const focusDoc=focus?agentDocuments(agentOverlay(run.snapshot,run.operations)).find(d=>d.id===focus.id):undefined,focusBudget=Number(process.env.AGENT_FOCUS_CHARACTERS)||12000;
  // The wiki index and source roles ride along, so the agent sees what it already wrote before it reads sources.
  const wiki=await readAgentWiki(run.owner_id,wikiReadableKeys(run.snapshot.scope)).catch(()=>({available:false,pages:[],roles:{}})),docs=wikiDocuments(state);
  // The persona and skills are the writer's synced AI settings, read when the run starts.
  const instructions=buildAgentInstructions({mode:run.mode,web:run.web,meaning:meaningAvailable(),today:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date()),persona:activePromptPreset(state.aiPreferences).prompt,skills:(state.aiPreferences?.skills||[]).map(skill=>({title:skill.title,description:skill.description,prompt:skill.prompt})),map:agentMap(agentOverlay(run.snapshot,run.operations),Number(process.env.AGENT_MAP_CHARACTERS)||16000),library:agentLibraryMap(state,run.snapshot.scope),focus:focus?{id:focus.id,title:focus.title,text:focusDoc?.text.slice(0,focusBudget)??'',more:Math.max(0,(focusDoc?.text.length??0)-focusBudget)}:null,pointed:pointed.map(p=>({id:p.id,title:p.title})),previous:run.events.find(e=>e.id==='previous')?.detail||'',memories:context.memories.map(m=>({title:m.title,content:m.content,sources:m.sources})),wiki:wiki.available?{index:wikiIndex(wiki.pages.map(page=>wikiView(page,docs)),Number(process.env.AGENT_WIKI_INDEX_CHARACTERS)||3000),roles:wikiRoleHints(wiki.roles,docs)}:null});

  return {run:{provider:run.provider,model:run.model,mode:run.mode,web:run.web,meaning:meaningAvailable(),images:transcribeAvailable(),reasoning:eventReasoning(run.events)},messages,instructions,maxSteps:Number(process.env.AGENT_MAX_STEPS)||80,toolBudget:Number(process.env.AGENT_TOOL_RESULT_CHARACTERS)||80000};
}

async function completeAgentRun(id:string,workflow:string,answer:string,usage:{input:number;output:number}|null,error='',failed=false){
  'use step';
  const run=await readAgentRun(id,workflow);
  let issue=error;

  if(!issue&&!failed&&run.mode==='execute'&&run.operations.length){try{await commitAgentChanges(id,run.owner_id,false,workflow);}catch(e){issue=e instanceof Error?e.message:'변경을 적용하지 못했습니다.';}}

  const result=await agentAdmin().from('agent_runs').update({status:failed?'failed':'completed',answer,error:issue,usage,updated_at:new Date().toISOString()}).eq('id',id).eq('status','running').eq('workflow_id',workflow);

  if(result.error)throw new Error('작업 결과를 보관하지 못했습니다.');
}

export async function runWritingAgent(id:string){
  'use workflow';
  const workflow=getWorkflowMetadata().workflowRunId;

  try{
    const {run,messages,instructions,maxSteps,toolBudget}=await prepareAgentRun(id,workflow);
    const agent=new WorkflowAgent({model:agentLanguageModel(run.provider,run.model,id,workflow),toolCallConcurrency:1,stopWhen:isStepCount(maxSteps),maxRetries:0,...run.reasoning!=='auto'&&{reasoning:run.reasoning},instructions,tools:writingAgentTools(id,workflow,run.mode,run.web,run.meaning,run.images),prepareStep:({messages:prompt,stepNumber})=>agentStepSettings(prompt,stepNumber,maxSteps,toolBudget)});
    const result=await agent.generate({messages});
    // The last step has no tools, so reaching the step limit ends in an answer; automatic apply is still held back.
    const issue=result.finishReason==='tool-calls'||result.finishReason==='length'||result.steps.length>=maxSteps?'실행 단계 또는 모델 출력 한도에 도달했습니다. 준비한 변경을 확인하고 이어서 요청하세요.':'';
    // A provider that reports no token counts leaves the usage unknown instead of zero.
    const {inputTokens:input,outputTokens:output}=result.totalUsage;
    await completeAgentRun(id,workflow,result.text,input===undefined&&output===undefined?null:{input:input||0,output:output||0},issue,false);
  }catch{
    try{await completeAgentRun(id,workflow,'',null,'작업을 완료하지 못했습니다. 연결, 모델 문맥, 작업 상태를 확인하세요.',true);}catch{/* Cancellation and revoked access retain the already saved state. */}
  }
}
