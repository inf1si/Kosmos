import { workspaceSchema, type Workspace } from './model';
import { applyNavigation, resolveNavigation } from './document-navigation';
import { preserveAIPreferences } from './ai-prompt-presets';
import { preserveNotes, preserveNoteDetails } from './personal-notes';
import { materializeNoteNavigation } from './note-navigation';
import { materializeTrash, preserveTrash } from './workspace-trash';
import { preserveTemplateData } from './workspace-templates';
import { preserveWorkShelves } from './work-shelves';
import { preserveWorkFavorites } from './work-favorites';

/** Shared preservation chain used by both live edits and pre-restore validation so validated and saved states match. */
export function applyWorkspaceEdit(current:Workspace,edit:(base:Workspace)=>Workspace,now=new Date().toISOString()):Workspace{
  // Materialize legacy folders before editing properties, so the first chapter edit does not rename them.
  const base=materializeTrash(materializeNoteNavigation({...current,works:current.works.map(w=>w.navigation?w:applyNavigation(w,resolveNavigation(w)))}));
  const withTemplates=preserveTemplateData(preserveTrash(preserveNoteDetails(preserveNotes(preserveAIPreferences(edit(structuredClone(base)),base),base),base),base),base);
  const edited=preserveWorkFavorites(preserveWorkShelves(withTemplates,base),base);

  return {...edited,authorProfile:edited.authorProfile??base.authorProfile,works:edited.works.map(w=>applyNavigation(w,resolveNavigation(w))),updatedAt:now};
}

/** Merge a restored ZIP or revision with preserved local fields and validate before touching Storage or IndexedDB. */
export function prepareRestoredWorkspace(current:Workspace,candidate:Workspace,now=new Date().toISOString()):Workspace{
  const merged=applyWorkspaceEdit(current,()=>structuredClone(candidate),now);

  if(merged.assets.length>2000){
    throw new Error(`복원하면 첨부가 ${merged.assets.length.toLocaleString('ko-KR')}개가 됩니다. 최대 2,000개까지 저장할 수 있습니다.`);
  }

  const parsed=workspaceSchema.safeParse(merged);

  if(!parsed.success){
    const custom=parsed.error.issues.find(issue=>issue.code==='custom'&&issue.message)?.message;

    throw new Error(custom||'복원할 작업 공간이 저장 한도를 넘거나 형식이 맞지 않습니다. 현재 원고와 첨부는 유지됩니다.');
  }

  return parsed.data;
}
