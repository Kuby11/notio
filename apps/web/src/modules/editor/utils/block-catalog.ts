import {
  BLOCK_TYPES,
  newId,
  type Block,
  type BlockContent,
  type BlockType,
} from '@notio/contracts';
import { richToPlain } from './rich-text';

/** Block type registry: a new type is added by registering, not by editing a switch. */
export interface BlockDefinition {
  type: BlockType;
  label: string;
  icon: string;
  create: () => BlockContent;
  toText: (content: BlockContent) => string;
}

const registry = new Map<BlockType, BlockDefinition>();

/** Registers a block type. Re-registering replaces the previous one. */
export function registerBlock(definition: BlockDefinition): void {
  registry.set(definition.type, definition);
}

export function getBlockDefinition(type: BlockType): BlockDefinition | undefined {
  return registry.get(type);
}

export function listBlockDefinitions(): BlockDefinition[] {
  return [...registry.values()];
}

export function createEmptyBlock(type: BlockType): BlockContent {
  const definition = registry.get(type);

  if (!definition) {
    throw new Error(`Block type ${type} is not registered`);
  }

  return definition.create();
}

function contentText(content: BlockContent): string {
  if (content.type === 'toggle') {
    return [richToPlain(content.content), ...(content.children ?? []).map(contentText)]
      .filter((line) => line.length > 0)
      .join('\n');
  }

  return 'content' in content ? richToPlain(content.content) : '';
}

/**
 * All contract types are registered on module import.
 *
 * Thanks to that the slash menu and serialisation see the same set: adding a
 * type only requires adding it to BLOCK_TYPES and to this list.
 */
export const DEFAULT_BLOCK_DEFINITIONS: readonly BlockDefinition[] = BLOCK_TYPES.map((type) => {
  switch (type) {
    case 'paragraph':
      return {
        type,
        label: 'Text',
        icon: '¶',
        create: () => ({ type, content: '' }),
        toText: contentText,
      };
    case 'heading':
      return {
        type,
        label: 'Heading',
        icon: 'H',
        create: () => ({ type, level: 1, content: '' }),
        toText: contentText,
      };
    case 'bulletedListItem':
      return {
        type,
        label: 'Bulleted list',
        icon: '•',
        create: () => ({ type, content: '' }),
        toText: contentText,
      };
    case 'numberedListItem':
      return {
        type,
        label: 'Numbered list',
        icon: '1.',
        create: () => ({ type, content: '' }),
        toText: contentText,
      };
    case 'toDo':
      return {
        type,
        label: 'To-do',
        icon: '☑',
        create: () => ({ type, checked: false, content: '' }),
        toText: contentText,
      };
    case 'quote':
      return {
        type,
        label: 'Quote',
        icon: '❝',
        create: () => ({ type, content: '' }),
        toText: contentText,
      };
    case 'code':
      return {
        type,
        label: 'Code',
        icon: '</>',
        create: () => ({ type, language: null, content: '' }),
        toText: contentText,
      };
    case 'divider':
      return {
        type,
        label: 'Divider',
        icon: '—',
        create: () => ({ type }),
        toText: () => '',
      };
    case 'image':
      return {
        type,
        label: 'Image',
        icon: '🖼',
        create: () => ({ type, fileId: null, url: null, caption: null }),
        toText: (content) => (content.type === 'image' ? (content.caption ?? '') : ''),
      };
    case 'video':
      return {
        type,
        label: 'Video',
        icon: '▶',
        create: () => ({ type, fileId: null, url: null, caption: null }),
        toText: (content) => (content.type === 'video' ? (content.caption ?? '') : ''),
      };
    case 'file':
      return {
        type,
        label: 'File',
        icon: '📎',
        create: () => ({ type, fileId: null, url: null, name: 'File', sizeBytes: null }),
        toText: (content) => (content.type === 'file' ? content.name : ''),
      };
    case 'emoji':
      return {
        type,
        label: 'Emoji',
        icon: '😀',
        create: () => ({ type, emoji: '⭐' }),
        toText: (content) => (content.type === 'emoji' ? content.emoji : ''),
      };
    case 'toggle':
      return {
        type,
        label: 'Toggle list',
        icon: '▸',
        create: () => ({ type, content: '' }),
        toText: contentText,
      };
    case 'table':
      return {
        type,
        label: 'Table',
        icon: '▦',
        create: () => ({
          type,
          headerRow: true,
          rows: [
            ['', '', ''],
            ['', '', ''],
            ['', '', ''],
          ],
        }),
        toText: (content) =>
          content.type === 'table' ? content.rows.map((cells) => cells.join('\t')).join('\n') : '',
      };
    case 'page':
      return {
        type,
        label: 'Page',
        icon: '📄',
        // The temporary id is replaced by the created page's id after the service responds.
        create: () => ({ type, pageId: newId(), title: '', icon: null }),
        toText: (content) => (content.type === 'page' ? content.title : ''),
      };
    case 'columns':
      return {
        type,
        label: 'Columns',
        icon: '◫',
        create: () => ({
          type,
          columns: [
            { children: [{ type: 'paragraph', content: '' }] },
            { children: [{ type: 'paragraph', content: '' }] },
          ],
        }),
        toText: (content) =>
          content.type === 'columns'
            ? content.columns
                .map((column) => (column.children ?? []).map(contentToText).join('\n'))
                .join('\n')
            : '',
      };
    case 'equation':
      return {
        type,
        label: 'Equation',
        icon: '∑',
        create: () => ({ type, expression: '' }),
        toText: (content) => (content.type === 'equation' ? content.expression : ''),
      };
    case 'linkToPage':
      return {
        type,
        label: 'Link to page',
        icon: '🔗',
        // pageId is filled in the picker dialog; without it the block is not saved.
        create: () => ({ type, pageId: '' }),
        toText: () => '',
      };
    case 'breadcrumb':
      return {
        type,
        label: 'Breadcrumb',
        icon: '⌂',
        create: () => ({ type }),
        toText: () => '',
      };
    case 'database':
      return {
        type,
        label: 'Database',
        icon: '🗂',
        create: () => ({ type, databaseId: newId() }),
        toText: () => '',
      };
  }
});

for (const definition of DEFAULT_BLOCK_DEFINITIONS) {
  registerBlock(definition);
}

/** Block text content; divider and image have none. */
export function contentToText(content: BlockContent): string {
  return contentText(content);
}

/** Text representation of a block for search and preview. */
export function blockToText(block: Block): string {
  const definition = registry.get(block.type);

  return definition ? definition.toText(block.content) : contentText(block.content);
}

/** Flat document text: used for previews and old migrations. */
export function toEditorText(blocks: readonly Block[]): string {
  return blocks
    .map((block) => blockToText(block))
    .filter((line) => line.length > 0)
    .join('\n');
}
