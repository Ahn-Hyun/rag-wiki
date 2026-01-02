import type { JSONContent } from '@tiptap/core';

export type BlockPayload = {
  block_id: string;
  block_type: string;
  content: JSONContent;
  text_content: string;
  block_order: number;
};

const collectText = (node?: JSONContent): string => {
  if (!node) return '';
  if (node.type === 'text' && node.text) return node.text;
  return (node.content ?? []).map(collectText).join(' ');
};

/**
 * Tiptap 문서에서 blockId가 있는 블록을 추출해 DB 저장용 payload로 변환
 */
export function extractBlocksFromDoc(doc: JSONContent | null | undefined): BlockPayload[] {
  if (!doc?.content) return [];
  const result: BlockPayload[] = [];
  let order = 0;

  const walk = (node: JSONContent) => {
    if (node.type && node.type !== 'text') {
      const blockId = (node.attrs as { blockId?: string } | undefined)?.blockId;
      if (blockId) {
        result.push({
          block_id: blockId,
          block_type: node.type,
          content: node,
          text_content: collectText(node).trim(),
          block_order: order++,
        });
      }
    }
    (node.content ?? []).forEach(walk);
  };

  doc.content.forEach(walk);
  return result;
}

