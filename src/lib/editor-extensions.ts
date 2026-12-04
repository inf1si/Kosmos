import { Node,Mark,Extension,mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { TableKit } from '@tiptap/extension-table';
import Superscript from '@tiptap/extension-superscript';
import Subscript from '@tiptap/extension-subscript';
import Highlight from '@tiptap/extension-highlight';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Plugin } from '@tiptap/pm/state';
import { uid, type RichAttributes } from './model';
import { z } from 'zod';
import { htmlParagraphAttrs,paragraphCss,inlineFontSize,listStyleType,validListStyle } from './manuscript-format';
import { searchPlugin,searchJumpPlugin } from './editor-search';
import { explicitWebAddress } from './editor-web-links';

export function uniqueFootnoteIdPlugin(){return new Plugin({appendTransaction(transactions,_old,state){if(!transactions.some(t=>t.docChanged))return null;const tr=state.tr,seen=new Set<string>();state.doc.descendants((node,pos)=>{if(node.type.name!=='footnote')return;const parsed=z.string().min(1).safeParse(node.attrs.noteId),id=parsed.success?parsed.data:undefined;

if(!id||seen.has(id)){const next=uid();seen.add(next);tr.setNodeMarkup(pos,undefined,{...node.attrs,noteId:next});}else seen.add(id);});

return tr.docChanged?tr:null;}});}

const Note=Node.create({name:'footnote',priority:1000,group:'inline',inline:true,atom:true,
  addAttributes(){return {noteId:{default:null,parseHTML:el=>el.getAttribute('data-note-id')},text:{default:'',parseHTML:el=>el.getAttribute('data-note-text')||''}};},parseHTML(){return [{tag:'sup[data-note-id]',priority:100}];},
  renderHTML({HTMLAttributes}){return ['sup',mergeAttributes({'data-note-id':HTMLAttributes.noteId,'data-note-text':HTMLAttributes.text,class:'editor-note',tabindex:0,role:'button','aria-label':'각주 내용 보기'}), '*'];},
  addProseMirrorPlugins(){return [uniqueFootnoteIdPlugin()];},
});

const WikiLink=Mark.create({name:'wikiLink',inclusive:false,addAttributes(){return {targetId:{default:null,parseHTML:el=>el.getAttribute('data-wiki-id')}};},
  parseHTML(){return [{tag:'span[data-wiki-id]'}];},renderHTML({HTMLAttributes}){return ['span',mergeAttributes({'data-wiki-id':HTMLAttributes.targetId,class:'editor-wiki-link'}),0];},
});

const StableBlocks=Extension.create({name:'stableBlocks',
  addGlobalAttributes(){return [{types:['paragraph','heading'],attributes:{blockId:{default:null,parseHTML:el=>el.getAttribute('data-block-id'),renderHTML:attrs=>({'data-block-id':attrs.blockId})}}}];},
  addProseMirrorPlugins(){return [new Plugin({appendTransaction(transactions,_old,state){if(!transactions.some(t=>t.docChanged))return;const tr=state.tr;const seen=new Set<string>();state.doc.descendants((node,pos)=>{if(!['paragraph','heading'].includes(node.type.name))return;const parsed=z.string().safeParse(node.attrs.blockId),id=parsed.success?parsed.data:undefined;

if(!id||seen.has(id)){const next=uid();seen.add(next);tr.setNodeMarkup(pos,undefined,{...node.attrs,blockId:next});}else seen.add(id);});

return tr.docChanged?tr:null;}})];},
});

const ParagraphFormat=Extension.create({name:'paragraphFormat',addGlobalAttributes(){return [{types:['paragraph','heading'],attributes:Object.fromEntries((['lineHeight','indent','firstLineIndent','spaceBefore','spaceAfter'] as const).map(key=>[key,{default:null,parseHTML:(el:HTMLElement)=>htmlParagraphAttrs(el.getAttribute('style')||'')[key]??null,renderHTML:(attrs:RichAttributes)=>{const style=paragraphCss({[key]:attrs[key]});

return style?{style}:{};}}]))}];}});

// Only this editor's own size spans are read back, so text pasted from web pages keeps the manuscript size.
const FontSize=Mark.create({name:'fontSize',
  addAttributes(){return {size:{default:null,parseHTML:el=>inlineFontSize(Number(el.getAttribute('data-font-size')))??null,renderHTML:attrs=>{const size=inlineFontSize(attrs.size);

return size?{'data-font-size':String(size),style:`font-size:${size}px`}:{};}}};},
  parseHTML(){return [{tag:'span[data-font-size]'}];},renderHTML({HTMLAttributes}){return ['span',HTMLAttributes,0];},
});

const ListStyle=Extension.create({name:'listStyle',addGlobalAttributes(){return [{types:['bulletList','orderedList'],attributes:{listStyle:{default:null,
  parseHTML:el=>{const type=el.tagName==='OL'?'orderedList':'bulletList',value=el.getAttribute('data-list-style');

return value&&validListStyle(type,value)?value:null;},
  renderHTML:attrs=>{const style=listStyleType({type:'bulletList',attrs})??listStyleType({type:'orderedList',attrs});

return style?{'data-list-style':style,style:`list-style-type:${style}`}:{};}}}}];}});

// Personal-note image: an attachment of the note shown in the body. The studio view resolves the private blob.
export const NoteImage=Node.create({name:'noteImage',group:'block',atom:true,draggable:true,
  addAttributes(){return {assetId:{default:null},alt:{default:''}};},
  parseHTML(){return [{tag:'figure[data-note-image]',getAttrs:el=>({assetId:el.getAttribute('data-note-image'),alt:el.getAttribute('data-alt')||''})}];},
  renderHTML({HTMLAttributes}){return ['figure',{'data-note-image':HTMLAttributes.assetId,'data-alt':HTMLAttributes.alt,class:'note-image'}];},
});

const SearchMarks=Extension.create({name:'searchMarks',addProseMirrorPlugins(){return [searchPlugin(),searchJumpPlugin()];}});

/** Selection/search transactions must not append and save a paragraph in an untouched list-only note. */
export function trailingParagraphPlugin(){return new Plugin({appendTransaction:(transactions,_old,state)=>{
  if(!transactions.some(tr=>tr.docChanged)||state.doc.lastChild?.type.name==='paragraph')return null;

  return state.tr.insert(state.doc.content.size,state.schema.nodes.paragraph.create());
}});}

const TrailingParagraph=Extension.create({name:'trailingParagraph',addProseMirrorPlugins(){return [trailingParagraphPlugin()];}});

const ManuscriptSuperscript=Superscript.extend({
  excludes:'subscript',
  parseHTML(){return [{tag:'sup:not([data-note-id])'},{style:'vertical-align',getAttrs:value=>value==='super'?null:false}];},
});

export const editorExtensions=[StarterKit.configure({trailingNode:false,link:{openOnClick:false,defaultProtocol:'https',shouldAutoLink:explicitWebAddress}}),TrailingParagraph,TextAlign.configure({types:['heading','paragraph']}),TableKit.configure({table:{resizable:true,renderWrapper:true,cellMinWidth:60}}),ManuscriptSuperscript,Subscript.extend({excludes:'superscript'}),Highlight,FontSize,Note,WikiLink,StableBlocks,ParagraphFormat,ListStyle,SearchMarks];

/** Personal notes add checklists and in-body images. Works keep the base set so their documents never hold these nodes. */
export const noteExtensions=[TaskList,TaskItem.configure({nested:true})];
