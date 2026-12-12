import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import PostList, { PostListView } from "@/components/blog/PostList";
import { getAllPosts } from "@/lib/blog/posts";
import styles from "./blog.module.css";

export const metadata: Metadata = {
  title: "blog · Jayden Le",
  description: "short, random thoughts from jayden",
};

export default function BlogIndex() {
  // Just what the list shows; a post's text stays on its own page.
  const posts = getAllPosts().map(({ slug, title, date, preview, tags }) => ({
    slug,
    title,
    date,
    preview,
    tags,
  }));

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1 className={styles.title}>blog</h1>
        <p className="text-dim">short, random thoughts.</p>
        {process.env.NODE_ENV === "development" && (
          <p className="mono">
            <Link href="/write">+ new post</Link>
          </p>
        )}
      </header>

      {posts.length === 0 ? (
        <p className="text-dim mono">coming soon.</p>
      ) : (
        // The page is prerendered, so the full list is in its HTML and the
        // ?tag= filter applies in the browser.
        <Suspense fallback={<PostListView posts={posts} tag={null} />}>
          <PostList posts={posts} />
        </Suspense>
      )}
    </main>
  );
}
