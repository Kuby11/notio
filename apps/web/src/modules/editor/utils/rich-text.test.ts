import { describe, expect, it } from 'vitest';
import {
  blockSegments,
  inlineSegmentsFromNode,
  inlineText,
  segmentsToInlineNodes,
} from './rich-text';

describe('editor rich-text conversion', () => {
  it('keeps valid content when legacy inline nodes have missing or unknown attributes', () => {
    const segments = inlineSegmentsFromNode({
      type: 'paragraph',
      content: [
        { type: 'inlineMath' },
        { type: 'inlineMath', attrs: { expression: '' } },
        { type: 'text' },
        {
          type: 'text',
          text: 'Visible',
          marks: [
            { type: 'strike' },
            { type: 'code' },
            { type: 'link' },
            { type: 'link', attrs: { href: '' } },
            { type: 'textColor', attrs: { color: 'invalid' } },
            { type: 'textBg' },
            { type: 'unknown' },
          ],
        },
        { type: 'wrapper', content: [{ type: 'text', text: 'Nested' }] },
        { type: 'hardBreak' },
      ],
    });

    expect(segments).toEqual([
      { text: 'Visible', marks: [{ type: 'strike' }, { type: 'code' }] },
      { text: 'Nested' },
      { text: '\n' },
    ]);
  });

  it('preserves empty lines and separates paragraphs when flattening rich text', () => {
    const first = { type: 'paragraph', content: segmentsToInlineNodes([{ text: 'a\n\nb' }], true) };
    const second = {
      type: 'paragraph',
      content: segmentsToInlineNodes('c\nd', false),
    };
    const quote = { type: 'blockquote', content: [first, second] };

    expect(inlineText({ type: 'text' })).toBe('');
    expect(inlineText(quote)).toBe('a\n\nbc\nd');
    expect(blockSegments(quote)).toEqual([
      { text: 'a' },
      { text: '\n' },
      { text: '\n' },
      { text: 'b' },
      { text: '\n' },
      { text: 'c\nd' },
    ]);
  });
});
