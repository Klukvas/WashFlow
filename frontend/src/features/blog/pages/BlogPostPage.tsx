import { useParams, Link, Navigate } from 'react-router';
import { ArrowLeft, Calendar } from 'lucide-react';
import { Seo } from '@/shared/components/Seo';
import { BlogContent } from '../components/BlogContent';
import { getPostBySlug } from '../blog-loader';

export function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const post = slug ? getPostBySlug(slug) : undefined;

  if (!post) {
    return <Navigate to="/blog" replace />;
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <Seo
        title={post.title}
        description={post.description}
        path={`/blog/${post.slug}`}
        image={
          post.image ? `https://washflow.solutions${post.image}` : undefined
        }
        lang={post.lang}
        article={{
          publishedTime: post.date,
          author: 'WashFlow Team',
        }}
        breadcrumbs={[
          { name: 'Home', url: 'https://washflow.solutions/' },
          { name: 'Blog', url: 'https://washflow.solutions/blog' },
          {
            name: post.title,
            url: `https://washflow.solutions/blog/${post.slug}`,
          },
        ]}
      />

      <Link
        to="/blog"
        className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to blog
      </Link>

      <h1 className="mb-4 text-3xl font-bold tracking-tight sm:text-4xl">
        {post.title}
      </h1>

      <div className="mb-8 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Calendar className="h-4 w-4" />
        {new Date(post.date).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        })}
      </div>

      <BlogContent content={post.content} />

      <div className="mt-12 border-t border-border pt-8">
        <Link
          to="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary/80"
        >
          <ArrowLeft className="h-4 w-4" />
          All articles
        </Link>
      </div>
    </article>
  );
}
