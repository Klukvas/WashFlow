import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { BlogContent } from './BlogContent';

function renderContent(content: string) {
  return render(
    <MemoryRouter>
      <BlogContent content={content} />
    </MemoryRouter>,
  );
}

describe('BlogContent', () => {
  it('renders a table with a markdown link in a cell', () => {
    const content = [
      '| Product |',
      '| --- |',
      '| [WashFlow](https://washflow.solutions) |',
    ].join('\n');

    renderContent(content);

    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Table' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'WashFlow' });
    expect(link).toHaveAttribute('href', 'https://washflow.solutions');
    expect(link.tagName).toBe('A');
  });

  it('uses router Link for internal links and anchor for external links', () => {
    const content = '[Internal](/pricing) and [External](https://example.com).';

    renderContent(content);

    const internal = screen.getByRole('link', { name: 'Internal' });
    expect(internal.tagName).toBe('A');
    expect(internal).toHaveAttribute('href', '/pricing');

    const external = screen.getByRole('link', { name: 'External' });
    expect(external.tagName).toBe('A');
    expect(external).toHaveAttribute('href', 'https://example.com');
  });
});
