import React, { type ReactNode } from 'react';

const INLINE_TAG_NAMES = ['u', 'red', 'blue', 'green', 'amber', 'purple', 'mark'] as const;
type ColorOption = 'red' | 'blue' | 'green' | 'amber' | 'purple';

interface InlineStyleState {
  isBold?: boolean;
  isItalic?: boolean;
  isUnderline?: boolean;
  activeColor?: ColorOption | null;
  isMark?: boolean;
}

const TAG_ONLY_REGEX = /<\/?(?:u|red|blue|green|amber|purple|mark)>/gi;

/**
 * Strips inline formatting tags (and optionally bold/italic markers) for structural line inspection.
 */
function stripFormattingForInspection(str: string): string {
  return str
    .replace(TAG_ONLY_REGEX, '')
    .replace(/^\*\*|\*\*$/g, '')
    .replace(/^\*|\*$/g, '')
    .trim();
}

/**
 * Strips all inline formatting tags and markdown syntax for clean plain-text card previews and JSON-LD snippets.
 */
export function stripFormattingToPlainText(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .replace(TAG_ONLY_REGEX, '')
    .replace(/^(\s*)#{1,3}\s+/gm, '$1')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Removes leading markdown heading hashes (e.g. "### ") even if preceded by inline formatting tags
 * like "<blue>### Key Responsibilities:</blue>" -> "<blue>Key Responsibilities:</blue>".
 */
function stripHeadingHashesPreservingTags(str: string): string {
  return str.replace(
    /^((?:<\/?(?:u|red|blue|green|amber|purple|mark)>|\*\*|\*|\s)*)#{1,3}\s+/i,
    '$1'
  );
}

/**
 * Removes leading numbered list prefix (e.g. "1. ") while preserving outer formatting tags.
 */
function stripNumberPrefixPreservingTags(str: string): { numLabel: string; restText: string } | null {
  const plain = stripFormattingForInspection(str);
  const plainMatch = plain.match(/^(\(?([0-9]{1,2}|[IVXLCDM]{1,4})\)?[\.\)]\s*)(.+)/i);
  if (!plainMatch) return null;

  const numLabel = plainMatch[1].trim();
  const restText = str.replace(
    /^((?:<\/?(?:u|red|blue|green|amber|purple|mark)>|\*\*|\*|\s)*)(\(?([0-9]{1,2}|[IVXLCDM]{1,4})\)?[\.\)]\s*)/i,
    '$1'
  );
  return { numLabel, restText };
}

/**
 * Wraps a single line of text with an inline formatting tag/markdown while keeping
 * structural block prefixes (e.g. "### ", "• ", "  • ", "1. ") OUTSIDE the inline tags.
 */
export function wrapLineWithInlineFormat(
  line: string,
  openToken: string,
  closeToken: string
): string {
  if (!line.trim()) return line;
  const match = line.match(/^(\s*(?:#{1,3}\s+|[•*\-●▪▸►○◦▫]\s+|\(?[0-9]{1,2}\)?[\.\)]\s+))(.*)$/);
  if (match) {
    const prefix = match[1];
    const body = match[2];
    if (!body.trim()) return line;
    return `${prefix}${openToken}${body}${closeToken}`;
  }
  return `${openToken}${line}${closeToken}`;
}

/**
 * Converts rich HTML copied from Gemini, ChatGPT, Google Docs, or web pages into clean Markdown
 * preserving headings, numbered lists, nested bullets, bold, italic, and underline.
 */
export function convertClipboardHtmlToMarkdown(html: string): string {
  if (!html || typeof DOMParser === 'undefined') return '';

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  const lines: string[] = [];

  const getInlineText = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent || '').replace(/\u00A0/g, ' ');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'br') return '\n';

    let inner = '';
    el.childNodes.forEach((child) => {
      inner += getInlineText(child);
    });

    if (!inner) return '';

    if (tag === 'strong' || tag === 'b' || (el.style?.fontWeight && Number(el.style.fontWeight) >= 600)) {
      const trimmed = inner.trim();
      if (!trimmed) return inner;
      const lead = inner.match(/^\s*/)?.[0] || '';
      const trail = inner.match(/\s*$/)?.[0] || '';
      return `${lead}**${trimmed}**${trail}`;
    }

    if (tag === 'em' || tag === 'i') {
      const trimmed = inner.trim();
      if (!trimmed) return inner;
      const lead = inner.match(/^\s*/)?.[0] || '';
      const trail = inner.match(/\s*$/)?.[0] || '';
      return `${lead}*${trimmed}*${trail}`;
    }

    if (tag === 'u') {
      const trimmed = inner.trim();
      if (!trimmed) return inner;
      const lead = inner.match(/^\s*/)?.[0] || '';
      const trail = inner.match(/\s*$/)?.[0] || '';
      return `${lead}<u>${trimmed}</u>${trail}`;
    }

    return inner;
  };

  const processList = (listEl: HTMLElement, depth: number) => {
    const isOrdered = listEl.tagName.toLowerCase() === 'ol';
    let counter = Number(listEl.getAttribute('start') || '1') || 1;

    Array.from(listEl.children).forEach((child) => {
      const childElTag = child.tagName.toLowerCase();

      // Chrome sometimes wraps partial nested-list selections in <ul><ul><li>...</li></ul></ul>
      if (childElTag === 'ul' || childElTag === 'ol') {
        processList(child as HTMLElement, depth);
        return;
      }

      if (childElTag !== 'li') return;

      const directTextParts: string[] = [];
      const nestedLists: HTMLElement[] = [];

      const collectLiContent = (parentNode: Node) => {
        parentNode.childNodes.forEach((liChild) => {
          if (liChild.nodeType === Node.ELEMENT_NODE) {
            const childEl = liChild as HTMLElement;
            const childTag = childEl.tagName.toLowerCase();
            if (childTag === 'ul' || childTag === 'ol') {
              nestedLists.push(childEl);
              return;
            }
            if (childTag === 'p' || childTag === 'div' || childTag === 'section') {
              if (childEl.querySelector('ul, ol')) {
                collectLiContent(childEl);
              } else {
                const pText = getInlineText(childEl).trim();
                if (pText) directTextParts.push(pText);
              }
              return;
            }
          }
          directTextParts.push(getInlineText(liChild));
        });
      };

      collectLiContent(child);

      const itemText = directTextParts.join(' ').replace(/\s+/g, ' ').trim();
      if (itemText) {
        if (depth === 0) {
          if (isOrdered) {
            lines.push(`${counter}. ${itemText}`);
            counter++;
          } else {
            lines.push(`• ${itemText}`);
          }
        } else {
          lines.push(`  • ${itemText}`);
        }
      }

      // Only increase nesting depth when this <li> actually had text (avoid double-indenting empty wrapper <li>s)
      const nextDepth = itemText ? depth + 1 : depth;
      nestedLists.forEach((nested) => processList(nested, nextDepth));
    });

    if (depth === 0) {
      lines.push('');
    }
  };

  const walkBlock = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || '').replace(/\u00A0/g, ' ').trim();
      if (txt) lines.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'script' || tag === 'style') return;

    if (tag === 'ul' || tag === 'ol') {
      processList(el, 0);
      return;
    }

    if (/^h[1-6]$/.test(tag)) {
      const headingText = getInlineText(el).replace(/^\*\*|\*\*$/g, '').trim();
      if (headingText) {
        lines.push(`### ${headingText}`);
        lines.push('');
      }
      return;
    }

    if (tag === 'p' || tag === 'blockquote') {
      const pText = getInlineText(el).trim();
      if (pText) {
        lines.push(pText);
        lines.push('');
      }
      return;
    }

    // Container elements like div/section/article/span: inspect children if block elements exist inside
    const hasBlockChildren = Array.from(el.children).some((c) =>
      ['p', 'div', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'].includes(
        c.tagName.toLowerCase()
      )
    );

    if (hasBlockChildren) {
      el.childNodes.forEach((child) => walkBlock(child));
    } else {
      const inline = getInlineText(el).trim();
      if (inline) {
        lines.push(inline);
        if (tag === 'div') lines.push('');
      }
    }
  };

  doc.body.childNodes.forEach((child) => walkBlock(child));
  return lines.join('\n').trim();
}

/**
 * Normalizes and cleans raw text (especially from Google Gemini) into clean,
 * structured markdown with proper headings, numbered steps, sub-bullets, and line spacing.
 */
export function formatGeminiText(rawText: string): string {
  if (!rawText) return '';

  const lines = rawText.split('\n');
  const processed: string[] = [];

  // Track whether we're inside a list-oriented section (responsibilities, requirements, skills, benefits)
  let inListSection = false;
  let inSubBulletGroup = false;
  let currentRootIndent: number | null = null;
  let seenSolidRootBullet = false;

  const getIndentWidth = (str: string): number => {
    const m = str.match(/^(\s*)/);
    if (!m) return 0;
    return m[1].replace(/\t/g, '    ').length;
  };

  const majorHeaderRegex =
    /^(job\s+description|job\s+summary(\s*&\s*description)?|position\s+summary|role\s+overview|about\s+(the\s+role|us)|company\s+overview|key\s+responsibilities|role\s+responsibilities|main\s+duties|duties(\s*&\s*responsibilities)?|responsibilities|requirements(\s*\/\s*qualifications)?|job\s+requirements|qualifications(\s*(&|\/)\s*.*)?|required\s+skills|candidate\s+profile|essential\s+criteria|what\s+you\s+bring|experience|skills|benefits|what\s+we\s+offer|salary\s*&\s*benefits|compensation|shift\s+details.*|working\s+(conditions|hours)|how\s+to\s+apply):?$/i;

  const listSectionRegex =
    /(responsibilities|duties|requirements|qualifications|skills|benefits|what\s+we\s+offer|criteria|shift\s+details|what\s+you\s+bring)/i;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      // Keep maximum 1 consecutive empty line to preserve breathing space
      if (processed.length > 0 && processed[processed.length - 1] !== '') {
        processed.push('');
      }
      continue;
    }

    const plainCheck = stripFormattingForInspection(trimmed);
    const hasExplicitHeading = /^#{1,3}\s+/i.test(plainCheck);

    // 1. Detect major section headers like "Key Responsibilities:", "Requirements / Qualifications:"
    const isMajorHeader = majorHeaderRegex.test(plainCheck) || hasExplicitHeading;

    if (isMajorHeader) {
      inListSection = listSectionRegex.test(plainCheck);
      inSubBulletGroup = false;
      currentRootIndent = null;
      seenSolidRootBullet = false;
      // Normalize so "### " is placed properly (preserving outer color tags cleanly if present)
      const withoutHash = stripHeadingHashesPreservingTags(trimmed);
      // Ensure blank line before section header (if not first line)
      if (processed.length > 0 && processed[processed.length - 1] !== '') {
        processed.push('');
      }
      processed.push(`### ${withoutHash.replace(/^###\s*/i, '')}`);
      continue;
    }

    // 2. Detect Numbered Section Headers like "1. Guest Rooms & Public Areas:" or "1. ..."
    const numSectionMatch = rawLine.match(/^(\s*)([0-9]{1,2}|[IVXLCDM]{1,4})[\.\)]\s*(.+)/i);
    if (numSectionMatch) {
      const num = numSectionMatch[2];
      const rest = numSectionMatch[3].trim();
      inListSection = true;
      inSubBulletGroup = false;
      currentRootIndent = null;
      seenSolidRootBullet = false;
      processed.push(`${num}. ${rest}`);
      continue;
    }

    // 3 & 4. Unified Smart Bullet Detection (supports *, •, -, ●, ▪, ▸, ►, ○, ◦, ▫, ▫️, o)
    // Preserves 2-level Gemini nesting even when copied from hollow-circle (○) or partially selected nested lists
    const bulletMatch = /^(\s*)([*•\-●▪▸►○◦▫]|▫️|o)\s+(.+)/.exec(rawLine);
    if (bulletMatch) {
      const indent = getIndentWidth(rawLine);
      const marker = bulletMatch[2];
      const content = bulletMatch[3].trim();
      const plainContent = stripFormattingForInspection(content);
      const isHollowMarker =
        marker === 'o' || marker === '○' || marker === '◦' || marker === '▫' || marker === '▫️';
      const looksLikeParentGroup =
        plainContent.endsWith(':') && plainContent.length < 90 && !plainContent.startsWith('http');

      const lastNonEmpty = [...processed].reverse().find((l) => l !== '');
      const prevWasNumbered = Boolean(lastNonEmpty && /^([0-9]{1,2}|[IVXLCDM]{1,4})[\.\)]\s+/i.test(lastNonEmpty));

      let isSubBullet = false;

      if (currentRootIndent === null) {
        if (indent >= 2 && (prevWasNumbered || (lastNonEmpty && lastNonEmpty.startsWith('• ')))) {
          isSubBullet = true;
          inSubBulletGroup = true;
          currentRootIndent = 0;
        } else if (isHollowMarker && !looksLikeParentGroup && prevWasNumbered) {
          isSubBullet = true;
          inSubBulletGroup = true;
          currentRootIndent = 0;
        } else {
          currentRootIndent = indent;
          if (!isHollowMarker) seenSolidRootBullet = true;
          isSubBullet = false;
        }
      } else if (indent > currentRootIndent) {
        isSubBullet = true;
      } else if (indent < currentRootIndent) {
        currentRootIndent = indent;
        if (!isHollowMarker) seenSolidRootBullet = true;
        isSubBullet = false;
      } else {
        // Same indentation as root bullets
        if (isHollowMarker && !looksLikeParentGroup && (seenSolidRootBullet || inSubBulletGroup)) {
          isSubBullet = true;
        } else {
          isSubBullet = false;
          if (!isHollowMarker) seenSolidRootBullet = true;
        }
      }

      if (isSubBullet) {
        processed.push(`  • ${content}`);
      } else {
        inSubBulletGroup = looksLikeParentGroup;
        processed.push(`• ${content}`);
      }
      continue;
    }

    // 5. Lone short heading ending with ":" inside body (e.g. "Planning & Budgeting:", "Required Documents:")
    if (plainCheck.endsWith(':') && plainCheck.length < 80 && !plainCheck.startsWith('http')) {
      if (inListSection) {
        // Inside a list section (e.g. under "Key Responsibilities:"), treat short colon lines as parent bullet groups
        const hasBoldOrTag = /^\*\*|^<(?:red|blue|green|amber|purple|u|mark)>/i.test(trimmed);
        inSubBulletGroup = true;
        processed.push(hasBoldOrTag ? `• ${trimmed}` : `• **${trimmed}**`);
      } else {
        inListSection = listSectionRegex.test(plainCheck);
        inSubBulletGroup = false;
        currentRootIndent = null;
        seenSolidRootBullet = false;
        if (processed.length > 0 && processed[processed.length - 1] !== '') {
          processed.push('');
        }
        processed.push(trimmed);
      }
      continue;
    }

    // 6. Auto-bulletize list items under list headings when Chrome stripped <li> markers on copy
    if (inListSection) {
      const sentenceCount = (plainCheck.match(/[.!?](\s|$)/g) || []).length;
      const looksLikeListItem =
        plainCheck.length <= 220 &&
        sentenceCount <= 1 &&
        !/^https?:\/\//i.test(plainCheck);

      if (looksLikeListItem) {
        const bulletPrefix = inSubBulletGroup ? '  • ' : '• ';
        // Compact extra blank line between consecutive auto-bullets so the list stays cohesive
        if (
          processed.length >= 2 &&
          processed[processed.length - 1] === '' &&
          (processed[processed.length - 2].startsWith('• ') ||
            processed[processed.length - 2].startsWith('  • '))
        ) {
          processed.pop();
        }
        processed.push(`${bulletPrefix}${trimmed}`);
        continue;
      }
    }

    // Standard paragraph line
    inSubBulletGroup = false;
    processed.push(trimmed);
  }

  // Also compact blank lines between consecutive root/indented bullets pasted from HTML <p> lists
  const compacted: string[] = [];
  for (let i = 0; i < processed.length; i++) {
    const curr = processed[i];
    const prev = compacted[compacted.length - 1];
    const next = processed[i + 1];
    if (
      curr === '' &&
      prev &&
      next &&
      (prev.startsWith('• ') || prev.startsWith('  • ')) &&
      (next.startsWith('• ') || next.startsWith('  • '))
    ) {
      continue;
    }
    compacted.push(curr);
  }

  return compacted.join('\n').trim();
}

/**
 * Internal tokenizer returning both React nodes and the final active inline state
 * so Key-Value pairs never break open tags across ":" boundaries.
 */
function renderInlineWithState(
  textStr: string,
  initialState: InlineStyleState = {}
): { nodes: ReactNode[]; finalState: InlineStyleState } {
  if (!textStr) return { nodes: [], finalState: initialState };

  const tokenRegex = /(<\/?(?:u|red|blue|green|amber|purple|mark)>|\*\*[\s\S]+?\*\*|\*[^*\n]+\*)/gi;
  const parts = textStr.split(tokenRegex);

  let isBold = Boolean(initialState.isBold);
  let isItalic = Boolean(initialState.isItalic);
  let isUnderline = Boolean(initialState.isUnderline);
  let activeColor: ColorOption | null = initialState.activeColor ?? null;
  let isMark = Boolean(initialState.isMark);

  const nodes: ReactNode[] = [];

  for (let idx = 0; idx < parts.length; idx++) {
    const part = parts[idx];
    if (!part) continue;

    const lower = part.toLowerCase();

    if (lower === '<u>') {
      isUnderline = true;
      continue;
    }
    if (lower === '</u>') {
      isUnderline = false;
      continue;
    }

    if (lower === '<red>') {
      activeColor = 'red';
      continue;
    }
    if (lower === '</red>') {
      activeColor = null;
      continue;
    }

    if (lower === '<blue>') {
      activeColor = 'blue';
      continue;
    }
    if (lower === '</blue>') {
      activeColor = null;
      continue;
    }

    if (lower === '<green>') {
      activeColor = 'green';
      continue;
    }
    if (lower === '</green>') {
      activeColor = null;
      continue;
    }

    if (lower === '<amber>') {
      activeColor = 'amber';
      continue;
    }
    if (lower === '</amber>') {
      activeColor = null;
      continue;
    }

    if (lower === '<purple>') {
      activeColor = 'purple';
      continue;
    }
    if (lower === '</purple>') {
      activeColor = null;
      continue;
    }

    if (lower === '<mark>') {
      isMark = true;
      continue;
    }
    if (lower === '</mark>') {
      isMark = false;
      continue;
    }

    // Bold: **text** (recursively parse inner content so nested <blue>/<u> tags work too!)
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      const inner = part.slice(2, -2);
      if (!inner.trim()) continue;
      const { nodes: innerNodes } = renderInlineWithState(inner, {
        isBold: true,
        isItalic,
        isUnderline,
        activeColor,
        isMark,
      });
      if (innerNodes.length > 0) {
        nodes.push(<React.Fragment key={`b-${idx}`}>{innerNodes}</React.Fragment>);
      }
      continue;
    }

    // Italic: *text* (recursively parse inner content)
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      const inner = part.slice(1, -1);
      if (!inner.trim()) continue;
      const { nodes: innerNodes } = renderInlineWithState(inner, {
        isBold,
        isItalic: true,
        isUnderline,
        activeColor,
        isMark,
      });
      if (innerNodes.length > 0) {
        nodes.push(<React.Fragment key={`i-${idx}`}>{innerNodes}</React.Fragment>);
      }
      continue;
    }

    // Plain text segment
    const cleanText = part.replace(/\*/g, '');
    if (!cleanText) continue;

    if (isBold || isItalic || isUnderline || activeColor || isMark) {
      nodes.push(
        wrapStyledContent(cleanText, idx, isBold, isItalic, isUnderline, activeColor, isMark)
      );
    } else {
      nodes.push(cleanText);
    }
  }

  return {
    nodes,
    finalState: { isBold, isItalic, isUnderline, activeColor, isMark },
  };
}

/**
 * Tokenizes and renders inline formatting tags safely without dangerouslySetInnerHTML.
 */
export function renderFormattedInlineText(textStr: string): ReactNode {
  if (!textStr) return null;
  const { nodes } = renderInlineWithState(textStr);
  return nodes.length > 0 ? nodes : null;
}

function wrapStyledContent(
  content: string,
  key: string | number,
  isBold: boolean,
  isItalic: boolean,
  isUnderline: boolean,
  color: ColorOption | null,
  isMark: boolean
): ReactNode {
  let classNames = '';

  if (isBold) {
    classNames += color ? ' font-bold' : ' font-bold text-slate-900 dark:text-white';
  }
  if (isItalic) {
    classNames += color ? ' italic' : ' italic text-slate-800 dark:text-slate-200';
  }
  if (isUnderline) {
    classNames += ' underline decoration-current decoration-2 underline-offset-4';
  }

  if (color === 'red') classNames += ' text-rose-600 dark:text-rose-400 font-semibold';
  else if (color === 'blue') classNames += ' text-blue-600 dark:text-blue-400 font-semibold';
  else if (color === 'green') classNames += ' text-emerald-600 dark:text-emerald-400 font-semibold';
  else if (color === 'amber') classNames += ' text-amber-600 dark:text-amber-400 font-semibold';
  else if (color === 'purple') classNames += ' text-purple-600 dark:text-purple-400 font-semibold';

  if (isMark) {
    classNames +=
      ' bg-amber-100 dark:bg-amber-900/50 text-amber-950 dark:text-amber-100 px-1.5 py-0.5 rounded font-medium shadow-2xs';
  }

  return (
    <span key={key} className={classNames.trim()}>
      {content}
    </span>
  );
}

/**
 * Main Content Formatter: parses full multiline descriptions/requirements into structured React elements
 * supporting headings, numbered sections, nested sub-bullets, inline colors/underline, and clean line spacing.
 */
export function renderFormattedContent(text: string | null | undefined): ReactNode {
  if (!text) return null;

  const lines = text.split('\n');

  const isConnectorLine = (str: string) => {
    const clean = str.replace(/^[-*•\(\)]+|\s+|[\(\)]+/g, '').toLowerCase();
    return (
      clean === 'සහ' ||
      clean === 'හෝ' ||
      clean === 'සහ/හෝ' ||
      clean === 'නැතහොත්' ||
      clean === 'or' ||
      clean === 'and' ||
      clean === 'and/or'
    );
  };

  return lines.map((line, i) => {
    const trimmed = line.trim();

    // 0. Empty line -> Breathing Space Spacer
    if (trimmed === '') {
      return <div key={i} className="h-3" aria-hidden="true" />;
    }

    const plainForCheck = stripFormattingForInspection(trimmed);
    // If line only contained empty formatting tags, skip cleanly
    if (!plainForCheck) {
      return null;
    }

    // 1. Detect Markdown Subheadings (e.g. "### ...", "## ...", "# ...", even if wrapped in <blue>...</blue>)
    if (/^#{1,3}\s+/.test(plainForCheck)) {
      const headingText = stripHeadingHashesPreservingTags(trimmed);
      return (
        <h4
          key={i}
          className="text-base font-bold text-blue-950 dark:text-blue-200 mt-5 mb-2.5 flex items-center gap-2 border-b border-blue-100 dark:border-slate-800 pb-1.5"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0"></span>
          <span>{renderFormattedInlineText(headingText)}</span>
        </h4>
      );
    }

    // 1.1 Detect Full Bold Title Lines (e.g. "**සුදුසුකම් (Requirements):**", "<blue>**Title**</blue>")
    const withoutInlineTags = trimmed.replace(TAG_ONLY_REGEX, '').trim();
    if (
      withoutInlineTags.startsWith('**') &&
      withoutInlineTags.endsWith('**') &&
      withoutInlineTags.length > 4 &&
      !withoutInlineTags.slice(2, -2).includes('**')
    ) {
      const cleanedTitle = trimmed.replace(/\*\*/g, '');
      return (
        <h4
          key={i}
          className="text-base font-bold text-slate-900 dark:text-white mt-5 mb-2.5 flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-1.5"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0"></span>
          <span>{renderFormattedInlineText(cleanedTitle)}</span>
        </h4>
      );
    }

    // 2. Detect Connector Words ("සහ", "හෝ", "නැතහොත්")
    if (isConnectorLine(plainForCheck)) {
      return (
        <div key={i} className="flex gap-2.5 items-start my-2">
          <span className="text-blue-500 dark:text-blue-400 font-bold shrink-0 mt-1 text-xs opacity-0 select-none">
            🔹
          </span>
          <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
            {renderFormattedInlineText(trimmed)}
          </span>
        </div>
      );
    }

    // 3. Detect Numbered Section Headers (e.g. "1. Guest Rooms & Public Areas:", "<blue>1. ...</blue>")
    const numResult = stripNumberPrefixPreservingTags(trimmed);
    if (numResult) {
      return (
        <div
          key={i}
          className="flex gap-2.5 items-start mt-4 mb-1.5 bg-blue-50/50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-blue-100/60 dark:border-slate-800"
        >
          <span className="shrink-0 px-2.5 py-0.5 text-xs font-black bg-blue-600 text-white rounded-md mt-0.5 shadow-xs">
            {numResult.numLabel}
          </span>
          <span className="leading-relaxed text-slate-900 dark:text-white font-bold text-sm sm:text-base">
            {renderFormattedInlineText(numResult.restText)}
          </span>
        </div>
      );
    }

    // 4. Detect Sub-bullets with indentation (e.g. "  • ...", "   * ...", "  ○ ...") OR "o ..." / "◦ ..."
    const isIndentedBullet = /^(\s{2,}|\t+)(?:[*•\-●▪▸►○◦▫o]|▫️)\s+(.+)/.exec(line);
    const isGeminiCircleBullet = /^(\s*)(?:o|◦)\s+(.+)/.exec(line);
    if (isIndentedBullet || isGeminiCircleBullet) {
      const cleaned = (isIndentedBullet ? isIndentedBullet[2] : isGeminiCircleBullet![2]).trim();
      return (
        <div key={i} className="flex gap-2.5 items-start mt-1.5 ml-4 sm:ml-7">
          <span className="text-blue-500 dark:text-blue-400 font-bold shrink-0 mt-1 text-[11px]">
            ▫️
          </span>
          <span className="leading-relaxed text-slate-700 dark:text-slate-300 text-sm">
            {renderFormattedInlineText(cleaned)}
          </span>
        </div>
      );
    }

    // 5. Detect Standard Root Bullet Items ("• ...", "* ...", "- ...", "○ ...", "● ...")
    const isRootBullet = /^(?:[*•\-●▪▸►○▫])\s+(.+)/.exec(trimmed);
    if (isRootBullet) {
      const cleaned = isRootBullet[1].trim();
      // Check if the next non-empty line is a sub-bullet so parent group bullets stand out cleanly
      let nextNonEmptyLine = '';
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].trim()) {
          nextNonEmptyLine = lines[j];
          break;
        }
      }
      const isParentGroupBullet =
        /^(\s{2,}|\t+)(?:[*•\-●▪▸►○◦▫o]|▫️)\s+/.test(nextNonEmptyLine) ||
        /^(\s*)(?:o|◦)\s+/.test(nextNonEmptyLine);

      return (
        <div
          key={i}
          className={`flex gap-2.5 items-start ${isParentGroupBullet ? 'mt-3.5' : 'mt-2'}`}
        >
          <span className="text-blue-600 dark:text-blue-400 font-bold shrink-0 mt-1 text-xs">
            🔹
          </span>
          <span
            className={
              isParentGroupBullet
                ? 'leading-relaxed text-slate-900 dark:text-white font-bold text-sm sm:text-base'
                : 'leading-relaxed text-slate-700 dark:text-slate-300 text-sm sm:text-base'
            }
          >
            {renderFormattedInlineText(cleaned)}
          </span>
        </div>
      );
    }

    // 6. Lone heading ending with a colon (checked BEFORE Key-Value pairs so "<blue>Title:</blue>" is a heading!)
    if (
      plainForCheck.endsWith(':') &&
      plainForCheck.length < 80 &&
      !plainForCheck.startsWith('http://') &&
      !plainForCheck.startsWith('https://')
    ) {
      return (
        <h4
          key={i}
          className="text-base font-bold text-slate-900 dark:text-white mt-5 mb-2 flex items-center gap-2 border-b border-slate-200/60 dark:border-slate-800 pb-1"
        >
          <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0"></span>
          <span>{renderFormattedInlineText(trimmed)}</span>
        </h4>
      );
    }

    // 7. Detect Key-Value Pairs (e.g. "තනතුර: ...", "Company: ...", "**Salary:** 50,000", "<blue>Salary:</blue> 50,000")
    // Ensure we don't split on "https://" or right before closing inline tags like "</blue>" and preserve open inline state across ":"
    const kvSplitMatch = trimmed.match(
      /^((?:<\/?(?:u|red|blue|green|amber|purple|mark)>|\*\*|\*|[^:<])+:(?!\/\/)(?:<\/(?:u|red|blue|green|amber|purple|mark)>|\*\*|\*)*\s*)(.+)/i
    );
    if (
      kvSplitMatch &&
      !plainForCheck.startsWith('http://') &&
      !plainForCheck.startsWith('https://') &&
      stripFormattingForInspection(kvSplitMatch[2]).length > 0
    ) {
      const keyPart = kvSplitMatch[1];
      const valPart = kvSplitMatch[2];
      const keyRendered = renderInlineWithState(keyPart, { isBold: true });
      const valRendered = renderInlineWithState(valPart, {
        ...keyRendered.finalState,
        isBold: false,
      });

      return (
        <div key={i} className="flex gap-2.5 items-start mt-2.5">
          <span className="text-blue-600 dark:text-blue-400 font-bold shrink-0 mt-1 text-sm">
            🔹
          </span>
          <div className="leading-relaxed">
            <strong className="text-slate-900 dark:text-white font-bold">
              {keyRendered.nodes}
            </strong>
            <span className="text-slate-700 dark:text-slate-300 ml-1">
              {valRendered.nodes}
            </span>
          </div>
        </div>
      );
    }

    // 8. Standard Paragraph
    return (
      <div
        key={i}
        className={
          i > 0
            ? 'mt-2 leading-relaxed text-slate-700 dark:text-slate-300 text-sm sm:text-base'
            : 'leading-relaxed text-slate-700 dark:text-slate-300 text-sm sm:text-base'
        }
      >
        {renderFormattedInlineText(line)}
      </div>
    );
  });
}
