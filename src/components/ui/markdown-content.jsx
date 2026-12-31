import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/core/lib/utils';

/**
 * Renderizador seguro de Markdown (GitHub Flavored Markdown).
 *
 * Segurança: o react-markdown NÃO interpreta HTML embutido por padrão (não
 * usamos rehype-raw), portanto o conteúdo é imune a injeção de HTML/scripts.
 * Suporta títulos, listas, tabelas, citações, código, links e ênfase.
 *
 * Estilização manual via overrides de componentes (o projeto não usa o plugin
 * de typography do Tailwind).
 *
 * V3 (TASK-V3-LEGAL-7): h1-h6 recebem `id` automático (slugify do texto)
 * para que o `LegalToc` consiga scrollar e destacar a seção ativa.
 */

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function withId(Component) {
  const WithHeadingId = ({ node: _node, children, ...props }) => {
    const text = typeof children === 'string' ? children : '';
    const id = slugify(text);
    return <Component id={id || undefined} {...props}>{children}</Component>;
  };
  WithHeadingId.displayName = `withId(${typeof Component === 'string' ? Component : (Component.displayName || Component.name || 'Component')})`;
  return WithHeadingId;
}

const COMPONENTS = {
  h1: withId(({ id, ...props }) => <h1 id={id} className="mt-4 mb-2 text-xl font-bold text-foreground first:mt-0" {...props} />),
  h2: withId(({ id, ...props }) => <h2 id={id} className="mt-4 mb-2 text-lg font-bold text-foreground first:mt-0" {...props} />),
  h3: withId(({ id, ...props }) => <h3 id={id} className="mt-3 mb-1.5 text-base font-semibold text-foreground first:mt-0" {...props} />),
  h4: withId(({ id, ...props }) => <h4 id={id} className="mt-3 mb-1.5 text-sm font-semibold text-foreground first:mt-0" {...props} />),
  h5: withId(({ id, ...props }) => <h5 id={id} className="mt-2 mb-1 text-sm font-semibold text-foreground first:mt-0" {...props} />),
  h6: withId(({ id, ...props }) => <h6 id={id} className="mt-2 mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground first:mt-0" {...props} />),
  p: ({ node: _node, ...props }) => <p className="my-2 leading-7 first:mt-0 last:mb-0" {...props} />,
  a: ({ node: _node, ...props }) => (
    <a
      className="font-medium text-accent underline underline-offset-2 hover:text-accent/80"
      target="_blank"
      rel="noopener noreferrer nofollow"
      {...props}
    />
  ),
  ul: ({ node: _node, ...props }) => <ul className="my-2 ml-5 list-disc space-y-1 marker:text-accent" {...props} />,
  ol: ({ node: _node, ...props }) => <ol className="my-2 ml-5 list-decimal space-y-1 marker:text-accent" {...props} />,
  li: ({ node: _node, ...props }) => <li className="leading-7" {...props} />,
  blockquote: ({ node: _node, ...props }) => (
    <blockquote className="my-3 border-l-4 border-accent/30 bg-accent/[0.06] py-1 pl-4 pr-2 italic text-foreground/80" {...props} />
  ),
  hr: () => <hr className="my-4 border-accent/15" />,
  strong: ({ node: _node, ...props }) => <strong className="font-semibold text-foreground" {...props} />,
  em: ({ node: _node, ...props }) => <em className="italic" {...props} />,
  // react-markdown v9 não fornece mais a prop `inline`; detectamos código de
  // bloco pela presença de quebra de linha no conteúdo.
  code: ({ node: _node, className, children, ...props }) => {
    const text = String(children ?? '');
    const isBlock = text.includes('\n');
    if (isBlock) {
      return (
        <code className={cn('font-mono text-[0.85em]', className)} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code className="rounded bg-accent/10 px-1.5 py-0.5 font-mono text-[0.85em] text-accent" {...props}>
        {children}
      </code>
    );
  },
  pre: ({ node: _node, ...props }) => (
    <pre className="my-3 overflow-x-auto rounded-lg bg-foreground p-3 text-background" {...props} />
  ),
  table: ({ node: _node, ...props }) => (
    <div className="my-3 w-full overflow-x-auto rounded-lg border border-accent/15">
      <table className="w-full border-collapse text-sm" {...props} />
    </div>
  ),
  thead: ({ node: _node, ...props }) => <thead className="bg-secondary/50" {...props} />,
  th: ({ node: _node, ...props }) => <th className="border border-accent/15 px-3 py-2 text-left font-semibold text-foreground" {...props} />,
  td: ({ node: _node, ...props }) => <td className="border border-accent/15 px-3 py-2 align-top text-foreground/80" {...props} />,
  img: ({ node: _node, ...props }) => <img className="my-2 max-h-80 rounded-lg border border-accent/15" loading="lazy" alt="" {...props} />,
};

export function MarkdownContent({ children, className }) {
  const content = String(children ?? '');
  if (!content.trim()) return null;
  return (
    <div className={cn('text-sm text-foreground/80 break-words', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS} skipHtml>
        {content}
      </ReactMarkdown>
    </div>
  );
}

export default MarkdownContent;
