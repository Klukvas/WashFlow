import { describe, expect, it } from 'vitest';
import { splitMarkdownTables } from './split-tables';

describe('splitMarkdownTables', () => {
  it('returns a single markdown block when there is no table', () => {
    const input = '# Title\n\nJust prose.';
    expect(splitMarkdownTables(input)).toEqual([
      { type: 'markdown', content: input },
    ]);
  });

  it('splits a pipe table from surrounding markdown', () => {
    const input = [
      'Before',
      '',
      '| A | B |',
      '| --- | --- |',
      '| 1 | 2 |',
      '',
      'After',
    ].join('\n');

    expect(splitMarkdownTables(input)).toEqual([
      { type: 'markdown', content: 'Before\n' },
      {
        type: 'table',
        header: ['A', 'B'],
        rows: [['1', '2']],
      },
      { type: 'markdown', content: '\nAfter' },
    ]);
  });

  it('keeps a lone pipe line in markdown', () => {
    const input = '| not a full table';
    expect(splitMarkdownTables(input)).toEqual([
      { type: 'markdown', content: input },
    ]);
  });

  it('keeps pipe tables inside fenced code unchanged', () => {
    const input = [
      '```',
      '| A | B |',
      '| --- | --- |',
      '| 1 | 2 |',
      '```',
    ].join('\n');

    expect(splitMarkdownTables(input)).toEqual([
      { type: 'markdown', content: input },
    ]);
  });

  it('parses cells with markdown intact', () => {
    const input = [
      '| Name | Site |',
      '| --- | --- |',
      '| [WashFlow](https://washflow.solutions) | **bold** |',
    ].join('\n');

    expect(splitMarkdownTables(input)).toEqual([
      {
        type: 'table',
        header: ['Name', 'Site'],
        rows: [['[WashFlow](https://washflow.solutions)', '**bold**']],
      },
    ]);
  });
});
