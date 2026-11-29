import React, { type ReactNode } from 'react';

/**
 * Normalizes and cleans raw text (especially from Google Gemini) into clean,
 * structured markdown with proper headings, numbered steps, sub-bullets, and line spacing.
 */
export function formatGeminiText(rawText: string): string {
  if (!rawText) return '';

  const lines = rawText.split('\n');
  const processed: string[] = [];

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

    // 1. Detect major section headers like "Key Responsibilities:", "Job Requirements:", "Qualifications:"
    const isMajorHeader =
      /^(key\s+responsibilities|responsibilities|duties|requirements|qualifications|qualifications\s+&.*|experience|skills|benefits|how\s+to\s+apply|about\s+the\s+role|working\s+conditions):?$/i.test(
        trimmed
      ) || /^###\s+/i.test(trimmed);

    if (isMajorHeader) {
      const cleanHeader = trimmed.replace(/^###\s*/, '');
      processed.push(`### ${cleanHeader}`);
      continue;
    }

    // 2. Detect Numbered Section Headers like "1. Guest Rooms & Public Areas:" or "1. ..."
    const numSectionMatch = rawLine.match(/^(\s*)([0-9]{1,2}|[IVXLCDM]{1,4})[\.\)]\s*(.+)/i);
    if (numSectionMatch) {
      const num = numSectionMatch[2];
      const rest = numSectionMatch[3].trim();
      processed.push(`${num}. ${rest}`);
      continue;
    }

    // 3. Detect Sub-bullets with indentation (e.g. "   * ...", "  o ...", "    - ...") OR any "o ..." (Gemini circle sub-bullet)
    const isIndentedBullet = /^(\s{2,}|\t+)[*•\-o]\s+(.+)/.exec(rawLine);
    const isGeminiCircleBullet = /^(\s*)o\s+(.+)/.exec(rawLine);
    if (isIndentedBullet) {
      const content = isIndentedBullet[2].trim();
      processed.push(`  • ${content}`);
      continue;
    } else if (isGeminiCircleBullet) {
      const content = isGeminiCircleBullet[2].trim();
      processed.push(`  • ${content}`);
      continue;
    }

    // 4. Detect Standard Root Bullets (e.g. "* ...", "- ...", "o ...", "• ...")
    const isRootBullet = /^[*•\-o]\s+(.+)/.exec(trimmed);
    if (isRootBullet) {
      const content = isRootBullet[1].trim();
      processed.push(`• ${content}`);
      continue;
    }

    // Standard text line
    processed.push(trimmed);
  }

  return processed.join('\n');
}

/**
 * Tokenizes and renders inline formatting tags:
 * - **bold**
 * - *italic*
 * - <u>underline</u>
 * - <red>text</red>
 * - <blue>text</blue>
 * - <green>text</green>
 * - <amber>text</amber>
 * - <purple>text</purple>
 * - <mark>text</mark>
 * Safely converts to React elements without dangerouslySetInnerHTML.
 */
export function renderFormattedInlineText(textStr: string): ReactNode {
  if (!textStr) return null;

  // Regex to split on all supported inline formatting tags
  const tokenRegex = /(<\/?(?:u|red|blue|green|amber|purple|mark)>|\*\*[^*]+\*\*|\*[^*]+\*)/gi;
  const parts = textStr.split(tokenRegex);

  // Active style states
  let isUnderline = false;
  let activeColor: 'red' | 'blue' | 'green' | 'amber' | 'purple' | null = null;
  let isMark = false;

  const nodes: ReactNode[] = [];

  for (let idx = 0; idx < parts.length; idx++) {
    const part = parts[idx];
    if (!part) continue;

    const lower = part.toLowerCase();

    // Check tags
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

    // Check Markdown Bold: **text**
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      const boldContent = part.slice(2, -2).trim();
      if (!boldContent) continue;
      nodes.push(
        wrapStyledContent(boldContent, idx, true, false, isUnderline, activeColor, isMark)
      );
      continue;
    }

    // Check Markdown Italic: *text*
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      const italicContent = part.slice(1, -1).trim();
      if (!italicContent) continue;
      nodes.push(
        wrapStyledContent(italicContent, idx, false, true, isUnderline, activeColor, isMark)
      );
      continue;
    }

    // Normal text segment with potential active styles
    const cleanText = part.replace(/\*/g, '');
    if (!cleanText) continue;

    if (isUnderline || activeColor || isMark) {
      nodes.push(
        wrapStyledContent(cleanText, idx, false, false, isUnderline, activeColor, isMark)
      );
    } else {
      nodes.push(cleanText);
    }
  }

  return nodes.length > 0 ? nodes : textStr;
}

function wrapStyledContent(
  content: string,
  key: string | number,
  isBold: boolean,
  isItalic: boolean,
  isUnderline: boolean,
  color: 'red' | 'blue' | 'green' | 'amber' | 'purple' | null,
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
    classNames += ' bg-amber-100 dark:bg-amber-900/50 text-amber-950 dark:text-amber-100 px-1.5 py-0.5 rounded font-medium shadow-2xs';
  }

  return (
    <span key={key} className={classNames.trim()}>
      {content}
    </span>
  );
}

/**
 * Main Content Formatter: parses full multiline descriptions/requirements into structured React elements
 * supporting headings, numbered sections, nested sub-bullets, and clean line spacing.
 */
export function renderFormattedContent(text: string | null | undefined): ReactNode {
  if (!text) return null;

  const lines = text.split('\n');

  // Helper for connector words ("සහ", "හෝ", "or", "and")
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

    // 1. Detect Markdown Subheadings (e.g. "### ...", "## ...", "# ...")
    if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      const headingText = trimmed.replace(/^#+\s*/, '');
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

    // 1.1 Detect Full Bold Title Lines (e.g. "**සුදුසුකම් (Requirements):**", "**Key Responsibilities:**")
    if (trimmed.startsWith('**') && trimmed.endsWith('**') && trimmed.length > 4) {
      const titleContent = trimmed.slice(2, -2).trim();
      return (
        <h4
          key={i}
          className="text-base font-bold text-slate-900 dark:text-white mt-5 mb-2.5 flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-1.5"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 dark:bg-blue-400 shrink-0"></span>
          <span>{renderFormattedInlineText(titleContent)}</span>
        </h4>
      );
    }

    // 2. Detect Connector Words ("සහ", "හෝ", "නැතහොත්")
    if (isConnectorLine(trimmed)) {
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

    // 3. Detect Numbered Section Headers (e.g. "1. Guest Rooms & Public Areas:", "1. ...")
    const numberMatch = trimmed.match(/^(\(?([0-9]{1,2}|[IVXLCDM]{1,4})\)?[\.\)]\s*)(.+)/i);
    if (numberMatch) {
      const numLabel = numberMatch[1].trim();
      const restText = numberMatch[3];
      return (
        <div
          key={i}
          className="flex gap-2.5 items-start mt-4 mb-1.5 bg-blue-50/50 dark:bg-slate-800/50 p-2.5 rounded-xl border border-blue-100/60 dark:border-slate-800"
        >
          <span className="shrink-0 px-2.5 py-0.5 text-xs font-black bg-blue-600 text-white rounded-md mt-0.5 shadow-xs">
            {numLabel}
          </span>
          <span className="leading-relaxed text-slate-900 dark:text-white font-bold text-sm sm:text-base">
            {renderFormattedInlineText(restText)}
          </span>
        </div>
      );
    }

    // 4. Detect Sub-bullets with indentation (e.g. "  • ...", "   * ...") OR "o ..." (Gemini sub-bullet)
    const isIndentedBullet = /^(\s{2,}|\t+)[*•\-o▫️]\s+(.+)/.exec(line);
    const isGeminiCircleBullet = /^(\s*)o\s+(.+)/.exec(line);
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

    // 5. Detect Standard Root Bullet Items ("• ...", "* ...", "- ...")
    const isRootBullet = /^[*•\-]\s+(.+)/.exec(trimmed);
    if (isRootBullet) {
      const cleaned = isRootBullet[1].trim();
      return (
        <div key={i} className="flex gap-2.5 items-start mt-2">
          <span className="text-blue-600 dark:text-blue-400 font-bold shrink-0 mt-1 text-xs">
            🔹
          </span>
          <span className="leading-relaxed text-slate-700 dark:text-slate-300 text-sm sm:text-base">
            {renderFormattedInlineText(cleaned)}
          </span>
        </div>
      );
    }

    // 6. Detect Key-Value Pairs (e.g. "තනතුර: ...", "Company: ...")
    // Only if it doesn't look like a lone section heading (i.e. has substantial value after colon)
    const colonMatch = trimmed.match(/^([^:]+:\s*)(.+)/);
    if (colonMatch && !trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      const keyPart = colonMatch[1];
      const valPart = colonMatch[2];
      return (
        <div key={i} className="flex gap-2.5 items-start mt-2.5">
          <span className="text-blue-600 dark:text-blue-400 font-bold shrink-0 mt-1 text-sm">
            🔹
          </span>
          <div className="leading-relaxed">
            <strong className="text-slate-900 dark:text-white font-bold">
              {renderFormattedInlineText(keyPart)}
            </strong>
            <span className="text-slate-700 dark:text-slate-300 ml-1">
              {renderFormattedInlineText(valPart)}
            </span>
          </div>
        </div>
      );
    }

    // 7. Lone heading ending with a colon (e.g. "Key Responsibilities:", "Required Documents:")
    if (trimmed.endsWith(':') && trimmed.length < 80) {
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
