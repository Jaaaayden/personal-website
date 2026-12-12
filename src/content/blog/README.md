New post: `npm run dev`, then <http://localhost:3000/write>. **publish** saves
`<slug>.md` here, **save draft** saves `_<slug>.md`, which the site skips.
Photos (button, paste or drop) are shrunk into `public/blog-photos`.
Commit the post and its photos; they go live once they reach `main`.

Or add the file by hand. The filename is the URL:

```
late-night-ramen.md  ->  /blog/late-night-ramen

---
title: late night ramen
date: 2026-11-13
summary: optional one-liner for the /blog list
tags: fun, food
---
the body is **markdown**.

![a caption](/blog-photos/ramen-1a2b3c4d-1600x1200.webp)

![text above | text below](/blog-photos/ramen-1a2b3c4d-1600x1200.webp 50%)

Photos on touching lines sit side by side. A YouTube link alone on its line is
a video, and takes the same text and size:

![before](/blog-photos/a-1a2b3c4d-1600x740.webp)
![after](/blog-photos/b-1a2b3c4d-1600x740.webp)

https://youtu.be/1A15sdip4hE

![text above | text below](https://youtu.be/1A15sdip4hE 50%)

> [!update 12/11/26] a dated note, added later.
```
