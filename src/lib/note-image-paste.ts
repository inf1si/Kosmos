import { Fragment, Slice, type Node } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

export type CopyNoteImages=(ids:string[],isCurrent:()=>boolean)=>Promise<Map<string,string>>;

function replaceImageIds(content:Fragment,ids:Map<string,string>):Fragment{
  const children:Node[]=[];
  content.forEach(node=>{
    const id=node.type.name==='noteImage'&&ids.get(node.attrs.assetId);

    if(id)children.push(node.type.create({...node.attrs,assetId:id},node.content,node.marks));
    else children.push(node.isLeaf?node:node.copy(replaceImageIds(node.content,ids)));
  });

  return Fragment.fromArray(children);
}

/** Leave ordinary paste and same-note images to ProseMirror. Copy foreign files before inserting their IDs. */
export function pasteNoteImages(view:EditorView,slice:Slice,owned:string[],copy:CopyNoteImages,dropAt?:number){
  const ids=new Set<string>();
  slice.content.descendants(node=>{
    if(node.type.name==='noteImage'&&!owned.includes(node.attrs.assetId))ids.add(node.attrs.assetId);
  });

  if(!ids.size)return false;
  const {doc,selection}=view.state;
  // End followed immediately by paste can precede the browser's selectionchange event.
  const native=view.dom.ownerDocument.getSelection();
  let target=selection;

  if(selection.empty&&native?.isCollapsed&&native.focusNode&&view.dom.contains(native.focusNode)){
    const pos=view.posAtDOM(native.focusNode,native.focusOffset);

    if(pos>=0&&doc.resolve(pos).parent.inlineContent)target=TextSelection.create(doc,pos);
  }

  const current=()=>!view.isDestroyed&&view.editable&&view.state.doc===doc;
  void copy([...ids],current).then(replacements=>{
    if(!current())throw new Error('붙여넣을 위치가 바뀌었습니다. 다시 시도하세요.');
    const pasted=new Slice(replaceImageIds(slice.content,replacements),slice.openStart,slice.openEnd);
    const tr=dropAt===undefined?view.state.tr.setSelection(target).replaceSelection(pasted):view.state.tr.replaceRange(dropAt,dropAt,pasted);
    view.dispatch(tr.scrollIntoView().setMeta('paste',true).setMeta('uiEvent',dropAt===undefined?'paste':'drop'));
  }).catch(error=>alert(error instanceof Error?error.message:'이미지를 복사하지 못했습니다.'));

  return true;
}
