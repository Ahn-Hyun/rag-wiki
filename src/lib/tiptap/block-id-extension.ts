import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

const BLOCK_NODE_TYPES = [
  'heading',
  'paragraph',
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
  'codeBlock',
];

const makeId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
};

/**
 * 모든 블록 노드에 안정적인 blockId 속성을 부여해
 * 저장/RAG 시 블록을 추적할 수 있게 한다.
 */
export const BlockIdExtension = Extension.create({
  name: 'block-id',

  addGlobalAttributes() {
    return [
      {
        types: BLOCK_NODE_TYPES,
        attributes: {
          blockId: {
            default: null,
            parseHTML: (element) => element.getAttribute('data-block-id'),
            renderHTML: (attributes) =>
              attributes.blockId ? { 'data-block-id': attributes.blockId } : {},
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('block-id'),
        appendTransaction: (_transactions, _oldState, newState) => {
          let tr = newState.tr;
          let modified = false;

          newState.doc.descendants((node, pos) => {
            if (!node.isBlock) return;

            const { blockId, ...rest } = node.attrs as { blockId?: string };
            if (!blockId) {
              const nextId = makeId();
              tr = tr.setNodeMarkup(pos, undefined, { ...rest, blockId: nextId });
              modified = true;
            }
          });

          return modified ? tr : null;
        },
      }),
    ];
  },
});

