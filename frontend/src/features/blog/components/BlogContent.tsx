import { Link } from 'react-router';
import Markdown from 'react-markdown';
import type { Components } from 'react-markdown';
import { splitMarkdownTables } from '../split-tables';

function isExternalHref(href: string | undefined): boolean {
  return Boolean(href && /^https?:\/\//i.test(href));
}

const linkClassName =
  'font-medium text-primary underline underline-offset-4 hover:text-primary/80';

function createMarkdownComponents(inline: boolean): Components {
  const p: NonNullable<Components['p']> = ({ children }) =>
    inline ? (
      <span className="text-muted-foreground">{children}</span>
    ) : (
      <p className="mb-4 text-muted-foreground leading-relaxed">{children}</p>
    );

  return {
    h2: ({ children }) => (
      <h2 className="mb-4 mt-10 text-2xl font-bold">{children}</h2>
    ),
    h3: ({ children }) => (
      <h3 className="mb-3 mt-8 text-xl font-semibold">{children}</h3>
    ),
    p,
    ul: ({ children }) => (
      <ul className="mb-4 list-disc space-y-2 pl-6 text-muted-foreground">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="mb-4 list-decimal space-y-2 pl-6 text-muted-foreground">
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
    strong: ({ children }) => (
      <strong className="font-semibold text-foreground">{children}</strong>
    ),
    a: ({ href, children }) => {
      if (isExternalHref(href)) {
        return (
          <a href={href} className={linkClassName}>
            {children}
          </a>
        );
      }
      return (
        <Link to={href ?? '/'} className={linkClassName}>
          {children}
        </Link>
      );
    },
    blockquote: ({ children }) => (
      <blockquote className="my-6 border-l-4 border-primary/30 pl-4 italic text-muted-foreground">
        {children}
      </blockquote>
    ),
  };
}

const proseMarkdownComponents = createMarkdownComponents(false);
const cellMarkdownComponents = createMarkdownComponents(true);

type BlogContentProps = {
  content: string;
};

export function BlogContent({ content }: BlogContentProps) {
  const blocks = splitMarkdownTables(content);

  return (
    <div className="prose prose-neutral dark:prose-invert max-w-none">
      {blocks.map((block, index) => {
        if (block.type === 'markdown') {
          if (!block.content) {
            return null;
          }
          return (
            <Markdown key={index} components={proseMarkdownComponents}>
              {block.content}
            </Markdown>
          );
        }

        return (
          <div
            key={index}
            className="mb-6 max-w-full overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Table"
          >
            <table className="min-w-[48rem] w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  {block.header.map((cell, cellIndex) => (
                    <th
                      key={cellIndex}
                      scope="col"
                      className="px-3 py-2 font-semibold text-foreground"
                    >
                      <Markdown components={cellMarkdownComponents}>
                        {cell}
                      </Markdown>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr
                    key={rowIndex}
                    className="border-b border-border align-top"
                  >
                    {row.map((cell, cellIndex) => (
                      <td
                        key={cellIndex}
                        className="px-3 py-2 text-muted-foreground"
                      >
                        <Markdown components={cellMarkdownComponents}>
                          {cell}
                        </Markdown>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
