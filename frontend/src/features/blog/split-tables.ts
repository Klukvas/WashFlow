export type MarkdownBlock = { type: 'markdown'; content: string };
export type TableBlock = {
  type: 'table';
  header: string[];
  rows: string[][];
};
export type ContentBlock = MarkdownBlock | TableBlock;

function isFenceToggle(line: string): boolean {
  return /^(`{3,}|~{3,})/.test(line.trimStart());
}

function isTableHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.endsWith('|');
}

function isTableBodyLine(line: string): boolean {
  return line.trimStart().startsWith('|');
}

function parsePipeRow(line: string): string[] {
  const trimmed = line.trim();
  const parts = trimmed.split('|');
  const start = 1;
  const end = trimmed.endsWith('|') ? parts.length - 1 : parts.length;
  return parts.slice(start, end).map((cell) => cell.trim());
}

function isSeparatorLine(line: string): boolean {
  if (!isTableHeaderLine(line)) {
    return false;
  }
  const cells = parsePipeRow(line);
  return (
    cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()))
  );
}

export function splitMarkdownTables(content: string): ContentBlock[] {
  const lines = content.split('\n');
  const blocks: ContentBlock[] = [];
  let markdownLines: string[] = [];
  let inFence = false;

  const flushMarkdown = () => {
    if (markdownLines.length === 0) {
      return;
    }
    blocks.push({
      type: 'markdown',
      content: markdownLines.join('\n'),
    });
    markdownLines = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (isFenceToggle(line)) {
      inFence = !inFence;
      markdownLines.push(line);
      i += 1;
      continue;
    }

    if (
      !inFence &&
      isTableHeaderLine(line) &&
      i + 1 < lines.length &&
      isSeparatorLine(lines[i + 1])
    ) {
      flushMarkdown();
      const header = parsePipeRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableBodyLine(lines[i])) {
        rows.push(parsePipeRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', header, rows });
      continue;
    }

    markdownLines.push(line);
    i += 1;
  }

  flushMarkdown();
  return blocks;
}
