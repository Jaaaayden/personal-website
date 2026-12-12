"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import blog from "@/app/blog/blog.module.css";
import { countTags, formatDate, tagHref } from "@/lib/blog/compose";
import type { Post } from "@/lib/blog/posts";

export type PostSummary = Omit<Post, "html">;

/** The posts, filtered by the address's ?tag=. Needs a Suspense boundary. */
export default function PostList({ posts }: { posts: PostSummary[] }) {
  return <PostListView posts={posts} tag={useSearchParams().get("tag")} />;
}

/** The filter chips and the list. A tag no post has shows every post. */
export function PostListView({
  posts,
  tag,
}: {
  posts: PostSummary[];
  tag: string | null;
}) {
  const tags = countTags(posts);
  const active = tags.some((t) => t.tag === tag) ? tag : null;
  const shown = active ? posts.filter((p) => p.tags.includes(active)) : posts;

  const chip = (label: string, count: number, value: string | null) => (
    <Link
      key={label}
      href={value === null ? "/blog" : tagHref(value)}
      scroll={false}
      className={`${blog.chip} ${value === active ? blog.chipActive : ""}`}
      aria-current={value === active ? "true" : undefined}
    >
      {label} <span className={blog.chipCount}>{count}</span>
    </Link>
  );

  return (
    <>
      {tags.length > 0 && (
        <nav className={`${blog.chips} mono`} aria-label="Filter by tag">
          {chip("all", posts.length, null)}
          {tags.map(({ tag: name, count }) => chip(name, count, name))}
        </nav>
      )}
      <ul className={blog.list}>
        {shown.map((post) => (
          <li key={post.slug}>
            <Link href={`/blog/${post.slug}`} className={blog.item}>
              <time dateTime={post.date} className={`${blog.date} mono`}>
                {formatDate(post.date)}
              </time>
              <span className={blog.itemText}>
                <span className={blog.itemTitle}>{post.title}</span>
                <span className={blog.itemPreview}>{post.preview}</span>
                {post.tags.length > 0 && (
                  <span className={`${blog.itemTags} mono`}>
                    {post.tags.map((t) => `#${t}`).join("  ")}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
