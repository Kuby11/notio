import {
  BlockColorPresetSchema,
  type InlineMark,
  type InlineSegment,
  type MathSegment,
  type RichText,
} from '@notio/contracts';
import type { EditorNode } from './block';

type InlineContent = InlineSegment | MathSegment;

export function inlineText(node: EditorNode): string {
  if (node.type === 'text') {
    return node.text ?? '';
  }

  if (node.type === 'hardBreak') {
    return '\n';
  }

  return (node.content ?? []).map(inlineText).join('');
}

/** PM marks of an inline node into contract marks; unknown ones are dropped. */
function pmMarksToInline(node: EditorNode): InlineMark[] {
  const marks: InlineMark[] = [];

  for (const mark of node.marks ?? []) {
    switch (mark.type) {
      case 'bold':
        marks.push({ type: 'bold' });
        break;
      case 'italic':
        marks.push({ type: 'italic' });
        break;
      case 'strike':
        marks.push({ type: 'strike' });
        break;
      case 'code':
        marks.push({ type: 'code' });
        break;
      case 'link': {
        const href = mark.attrs?.['href'];

        if (typeof href === 'string' && href.length > 0) {
          marks.push({ type: 'link', href });
        }

        break;
      }
      case 'textColor': {
        const parsed = BlockColorPresetSchema.safeParse(mark.attrs?.['color']);

        if (parsed.success) {
          marks.push({ type: 'color', color: parsed.data });
        }

        break;
      }
      case 'textBg': {
        const parsed = BlockColorPresetSchema.safeParse(mark.attrs?.['color']);

        if (parsed.success) {
          marks.push({ type: 'backgroundColor', color: parsed.data });
        }

        break;
      }
    }
  }

  return marks;
}

/** Inline content of a PM node into rich text segments (text, formulas, breaks). */
export function inlineSegmentsFromNode(node: EditorNode): InlineContent[] {
  const segments: InlineContent[] = [];

  const walk = (current: EditorNode): void => {
    if (current.type === 'hardBreak') {
      segments.push({ text: '\n' });
      return;
    }

    if (current.type === 'inlineMath') {
      const expression = current.attrs?.['expression'];

      if (typeof expression === 'string' && expression.length > 0) {
        segments.push({ math: expression });
      }

      return;
    }

    if (current.type === 'text') {
      const text = current.text ?? '';

      if (text.length === 0) {
        return;
      }

      const marks = pmMarksToInline(current);

      segments.push(marks.length > 0 ? { text, marks } : { text });
      return;
    }

    for (const child of current.content ?? []) {
      walk(child);
    }
  };

  for (const child of node.content ?? []) {
    walk(child);
  }

  return segments;
}

/** Segments of all paragraphs of a node across line breaks (blockquote, listItem). */
export function blockSegments(node: EditorNode): InlineContent[] {
  const segments: InlineContent[] = [];
  const paragraphs = (node.content ?? []).filter((child) => child.type === 'paragraph');

  paragraphs.forEach((paragraph, index) => {
    if (index > 0) {
      segments.push({ text: '\n' });
    }

    segments.push(...inlineSegmentsFromNode(paragraph));
  });

  return segments;
}

/** Flat rich text — for search, preview and the code block. */
export function richToPlain(content: RichText): string {
  return typeof content === 'string'
    ? content
    : content.map((segment) => ('math' in segment ? segment.math : segment.text)).join('');
}

/** Contract marks into a segment's PM marks. */
function inlineMarksToPm(marks: InlineMark[]): NonNullable<EditorNode['marks']> {
  return marks.map((mark) => {
    switch (mark.type) {
      case 'link':
        return { type: 'link', attrs: { href: mark.href } };
      case 'color':
        return { type: 'textColor', attrs: { color: mark.color } };
      case 'backgroundColor':
        return { type: 'textBg', attrs: { color: mark.color } };
      default:
        return { type: mark.type };
    }
  });
}

/** Rich text (string or segments) into PM inline nodes. */
export function segmentsToInlineNodes(content: RichText, breakLines: boolean): EditorNode[] {
  if (typeof content === 'string') {
    return inlineNodes(content, breakLines);
  }

  const nodes: EditorNode[] = [];

  for (const segment of content) {
    if ('math' in segment) {
      nodes.push({ type: 'inlineMath', attrs: { expression: segment.math } });
      continue;
    }

    const marks = inlineMarksToPm(segment.marks ?? []);
    const lines = breakLines ? segment.text.split('\n') : [segment.text];

    lines.forEach((line, index) => {
      if (index > 0) {
        nodes.push({ type: 'hardBreak' });
      }

      if (line.length > 0) {
        nodes.push({ type: 'text', text: line, ...(marks.length > 0 ? { marks } : {}) });
      }
    });
  }

  return nodes;
}

export function inlineNodes(text: string, breakLines: boolean): EditorNode[] {
  if (text.length === 0) {
    return [];
  }

  if (!breakLines) {
    return [{ type: 'text', text }];
  }

  const nodes: EditorNode[] = [];

  for (const [index, line] of text.split('\n').entries()) {
    if (index > 0) {
      nodes.push({ type: 'hardBreak' });
    }

    if (line.length > 0) {
      nodes.push({ type: 'text', text: line });
    }
  }

  return nodes;
}
