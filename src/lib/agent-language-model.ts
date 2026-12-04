import { FatalError } from 'workflow';
import { WORKFLOW_SERIALIZE,WORKFLOW_DESERIALIZE } from '@workflow/serde';
import { providerConfig,type AIProvider } from './ai-provider';

import type { vertexLanguageModel } from './vertex-runtime';

type RuntimeModel=ReturnType<typeof vertexLanguageModel>;

/** Only provider/model identifiers (and optional run guard) cross durable boundaries. Vertex authentication resolves inside a model step. */
export class AgentLanguageModel {
  readonly specificationVersion='v4' as const;
  readonly supportedUrls={};
  readonly provider:string;
  constructor(readonly vendor:AIProvider,readonly modelId:string,readonly runId?:string,readonly workflow?:string){this.provider=`writing-agent.${vendor}`;}
  static [WORKFLOW_SERIALIZE](model:AgentLanguageModel){return {vendor:model.vendor,modelId:model.modelId,...model.runId&&{runId:model.runId},...model.workflow&&{workflow:model.workflow}};}
  static [WORKFLOW_DESERIALIZE](value:{vendor:AIProvider;modelId:string;runId?:string;workflow?:string}){return new AgentLanguageModel(value.vendor,value.modelId,value.runId,value.workflow);}
  async doGenerate(options:Parameters<RuntimeModel['doGenerate']>[0]){return generateAgentModel(this.vendor,this.modelId,options,this.runId,this.workflow);}
  async doStream(options:Parameters<RuntimeModel['doStream']>[0]){return streamAgentModel(this.vendor,this.modelId,options,this.runId,this.workflow);}
}

export function agentLanguageModel(provider:AIProvider,modelId:string,runId?:string,workflow?:string){return new AgentLanguageModel(provider,modelId,runId,workflow);}

async function ensureRunActive(runId?:string,workflow?:string){
  if(!runId||!workflow)return;
  const {readAgentRun}=await import('./agent-server');

  try{await readAgentRun(runId,workflow);}catch(error){throw new FatalError(error instanceof Error?error.message:'작업이 중단되었습니다.');}
}

async function generateAgentModel(vendor:AIProvider,modelId:string,options:Parameters<RuntimeModel['doGenerate']>[0],runId?:string,workflow?:string){
  'use step';
  await ensureRunActive(runId,workflow);
  const {vertexLanguageModel}=await import('./vertex-runtime'),config=providerConfig(vendor,process.env,modelId);

  if(!config)throw new FatalError('Vertex AI 서버 인증과 모델을 설정하세요.');

  try{return await vertexLanguageModel(config).doGenerate(options);}catch{throw new Error('Vertex AI 요청을 완료하지 못했습니다. 모델, 접근 권한, 할당량을 확인하세요.');}
}

async function streamAgentModel(vendor:AIProvider,modelId:string,options:Parameters<RuntimeModel['doStream']>[0],runId?:string,workflow?:string){
  'use step';
  await ensureRunActive(runId,workflow);
  const {vertexLanguageModel}=await import('./vertex-runtime'),config=providerConfig(vendor,process.env,modelId);

  if(!config)throw new FatalError('Vertex AI 서버 인증과 모델을 설정하세요.');

  try{return await vertexLanguageModel(config).doStream(options);}catch{throw new Error('Vertex AI 요청을 완료하지 못했습니다. 모델, 접근 권한, 할당량을 확인하세요.');}
}
