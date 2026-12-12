import { describe, expect, it } from "vitest";
import {
  escapeHtml,
  parseFrontmatter,
  renderInline,
  renderMarkdown,
  toPlainText,
} from "../markdown";

describe("parseFrontmatter", () => {
  it("splits key: value lines from the body", () => {
    const { data, body } = parseFrontmatter(
      "---\ntitle: hello world\ndate: 2026-11-13\n---\nbody text\n"
    );
    expect(data).toEqual({ title: "hello world", date: "2026-11-13" });
    expect(body).toBe("body text\n");
  });

  it("handles CRLF, a BOM, quotes, and colons inside values", () => {
    const { data, body } = parseFrontmatter(
      '﻿---\r\ntitle: "ramen: a review"\r\nsummary: \'it was good\'\r\n---\r\nhi'
    );
    expect(data).toEqual({ title: "ramen: a review", summary: "it was good" });
    expect(body).toBe("hi");
  });

  it("returns the whole file as body when there is no frontmatter", () => {
    expect(parseFrontmatter("just text")).toEqual({ data: {}, body: "just text" });
  });
});

describe("escapeHtml", () => {
  it("escapes the five HTML-significant characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;"
    );
  });
});

describe("renderInline", () => {
  it("renders bold, italic and inline code", () => {
    expect(renderInline("**bold** and *it* and _also_ and `x < y`")).toBe(
      "<strong>bold</strong> and <em>it</em> and <em>also</em> and <code>x &lt; y</code>"
    );
  });

  it("leaves snake_case and lone asterisks alone", () => {
    expect(renderInline("my_var_name is 2 * 3 * 4")).toBe(
      "my_var_name is 2 * 3 * 4"
    );
  });

  it("does not format inside code spans", () => {
    expect(renderInline("`**not bold**`")).toBe("<code>**not bold**</code>");
  });

  it("renders external links in a new tab and internal links in place", () => {
    expect(renderInline("[gh](https://github.com/x?a=1&b=2)")).toBe(
      '<a href="https://github.com/x?a=1&amp;b=2" target="_blank" rel="noreferrer">gh</a>'
    );
    expect(renderInline("[**home**](/)")).toBe(
      '<a href="/"><strong>home</strong></a>'
    );
  });

  it("drops dangerous link schemes but keeps the text", () => {
    expect(renderInline("[click](javascript:alert(1))")).not.toContain("href");
    expect(renderInline("[click](java\tscript:alert(1))")).not.toContain("href");
    expect(renderInline("[click](data:text/html,hi)")).toBe("click");
  });

  it("escapes raw HTML instead of rendering it", () => {
    expect(renderInline('<script>alert("x")</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"
    );
    expect(renderInline('<img src=x onerror="alert(1)">')).not.toContain("<img");
  });

  it("can't be tricked by forged placeholder characters", () => {
    expect(renderInline("\u00000\u0001 `<b>`")).toBe("0 <code>&lt;b&gt;</code>");
  });
});

describe("renderMarkdown", () => {
  it("wraps consecutive lines in a paragraph and splits on blank lines", () => {
    expect(renderMarkdown("one\ntwo\n\nthree")).toBe("<p>one\ntwo</p>\n<p>three</p>");
  });

  it("shifts headings down a level so the title stays the only h1", () => {
    expect(renderMarkdown("# big\n## smaller\n###### tiny")).toBe(
      "<h2>big</h2>\n<h3>smaller</h3>\n<h6>tiny</h6>"
    );
    expect(renderMarkdown("# C#")).toBe("<h2>C#</h2>");
  });

  it("renders fenced code blocks verbatim and escaped", () => {
    expect(renderMarkdown("```ts\nconst a = <T>(x: T) => **x**;\n\n```")).toBe(
      '<pre><code class="language-ts">const a = &lt;T&gt;(x: T) =&gt; **x**;\n</code></pre>'
    );
  });

  it("renders bullet and numbered lists, with continuation lines", () => {
    expect(renderMarkdown("- a\n* **b**\n  more b\n\n3. c\n4. d")).toBe(
      '<ul><li>a</li><li><strong>b</strong> more b</li></ul>\n<ol start="3"><li>c</li><li>d</li></ol>'
    );
  });

  it("renders blockquotes with nested markdown", () => {
    expect(renderMarkdown("> quoted *text*\n> - item")).toBe(
      "<blockquote><p>quoted <em>text</em></p>\n<ul><li>item</li></ul></blockquote>"
    );
  });

  it("renders horizontal rules and lets blocks interrupt paragraphs", () => {
    expect(renderMarkdown("para\n- list\n\n---")).toBe(
      "<p>para</p>\n<ul><li>list</li></ul>\n<hr />"
    );
  });

  it("escapes raw HTML blocks", () => {
    expect(renderMarkdown("<div onclick=x>hi</div>")).toBe(
      "<p>&lt;div onclick=x&gt;hi&lt;/div&gt;</p>"
    );
  });
});

describe("review fixes", () => {
  it("keeps a code span inside a link label", () => {
    expect(renderInline("[`npm i`](https://x.com)")).toBe(
      '<a href="https://x.com" target="_blank" rel="noreferrer"><code>npm i</code></a>'
    );
    expect(toPlainText("[`x`](/y)")).toBe("x");
  });

  it("keeps balanced parens in link URLs", () => {
    expect(renderInline("[wiki](https://en.wikipedia.org/wiki/Foo_(bar))")).toBe(
      '<a href="https://en.wikipedia.org/wiki/Foo_(bar)" target="_blank" rel="noreferrer">wiki</a>'
    );
  });

  it("only lets 1. interrupt a paragraph", () => {
    expect(renderMarkdown("I was born in\n1999. it was cold")).toBe(
      "<p>I was born in\n1999. it was cold</p>"
    );
    expect(renderMarkdown("steps:\n1. go")).toBe("<p>steps:</p>\n<ol><li>go</li></ol>");
  });

  it("nests ***bold italic*** correctly", () => {
    expect(renderInline("***x***")).toBe("<strong><em>x</em></strong>");
  });

  it("renders indented sub-lists inside their parent item", () => {
    expect(renderMarkdown("- a\n  - nested\n- b")).toBe(
      "<ul><li>a<ul><li>nested</li></ul></li><li>b</li></ul>"
    );
    expect(renderMarkdown("1. a\n   - x\n   - y\n2. b")).toBe(
      "<ol><li>a<ul><li>x</li><li>y</li></ul></li><li>b</li></ol>"
    );
  });

  it("only closes a code block on a bare fence line", () => {
    expect(renderMarkdown("```\n```bash is the syntax\nmore\n```\nafter")).toBe(
      "<pre><code>```bash is the syntax\nmore</code></pre>\n<p>after</p>"
    );
  });
});

describe("toPlainText", () => {
  it("strips markup and decodes entities", () => {
    expect(toPlainText("## hi\n\nsome **bold**, `a < b` & [link](/x)")).toBe(
      "hi some bold, a < b & link"
    );
  });
});

describe("photos", () => {
  it("puts a photo on its own line in a figure, with its caption", () => {
    expect(renderMarkdown("hi\n![the *broth*](/blog-photos/a-1b-800x600.webp)\nbye")).toBe(
      '<p>hi</p>\n<figure><a href="/blog-photos/a-1b-800x600.webp" target="_blank" rel="noreferrer"><img src="/blog-photos/a-1b-800x600.webp" alt="the broth" width="800" height="600" style="max-width:min(100%,107vh)" loading="lazy" /></a><figcaption>the <em>broth</em></figcaption></figure>\n<p>bye</p>'
    );
  });

  it("works without a caption, without a size, and mid-line", () => {
    expect(renderMarkdown("![](https://x.com/a.png)")).toBe(
      '<figure><a href="https://x.com/a.png" target="_blank" rel="noreferrer" aria-label="open photo"><img src="https://x.com/a.png" alt="" loading="lazy" /></a></figure>'
    );
    expect(renderInline("see ![x](/a.png) here")).toBe(
      'see <img src="/a.png" alt="x" loading="lazy" /> here'
    );
    expect(renderInline("[![x](/a.png)](/b)")).toBe(
      '<a href="/b"><img src="/a.png" alt="x" loading="lazy" /></a>'
    );
  });

  it("can't inject markup or odd schemes", () => {
    expect(renderMarkdown('![" onerror="x](/a.png)')).not.toContain('" onerror="');
    expect(renderMarkdown("![hi](javascript:alert(1))")).toBe("<p>hi</p>");
    expect(renderInline("a ![hi](data:image/svg+xml,x)")).toBe("a hi");
  });

  it("leaves the caption, not the markup, in previews", () => {
    expect(toPlainText("one\n\n![two](/a.png)\n\nthree")).toBe("one two three");
  });
});

describe("updates", () => {
  it("renders a dated note", () => {
    expect(renderMarkdown("before\n\n> [!update 12/11/26] it's **fixed**\n\nafter")).toBe(
      "<p>before</p>\n<aside><small>update · dec 11, 2026</small>\n<p>it&#39;s <strong>fixed</strong></p></aside>\n<p>after</p>"
    );
  });

  it("works undated and over several lines", () => {
    expect(renderMarkdown("> [!update]\n> one\n>\n> - two")).toBe(
      "<aside><small>update</small>\n<p>one</p>\n<ul><li>two</li></ul></aside>"
    );
  });

  it("escapes the date, and leaves ordinary quotes alone", () => {
    expect(renderMarkdown("> [!update <b>] x")).toContain("&lt;b&gt;");
    expect(renderMarkdown("> an [!update] inside")).toContain("<blockquote>");
  });
});

describe("photo layout", () => {
  it("scales a photo and puts text above and below it", () => {
    const html = renderMarkdown("![before: **#37** | dec 1](/a.png 50%)");
    expect(html).toContain('<figure style="--size:50%"><p data-above>before: <strong>#37</strong></p><a ');
    expect(html).toContain('alt="before: #37: dec 1"');
    expect(html).toContain("<figcaption>dec 1</figcaption></figure>");
  });

  it("keeps text above without any below", () => {
    const html = renderMarkdown("![before |](/a.png)");
    expect(html).toContain("<p data-above>before</p>");
    expect(html).not.toContain("figcaption");
  });

  it("puts photos on touching lines side by side, at one height", () => {
    const html = renderMarkdown("![a](/a-1-1600x800.webp 80%)\n![b](/b-1-800x800.webp 80%)\ntext");
    expect(html).toMatch(/^<div data-row style="--columns:minmax\(0,2\.000fr\) minmax\(0,1\.000fr\);--size:80%"><figure>/);
    expect(html.match(/<figure>/g)).toHaveLength(2);
    expect(html).toMatch(/<\/div>\n<p>text<\/p>$/);
  });

  it("stacks them when a blank line is between", () => {
    expect(renderMarkdown("![](/a.png)\n\n![](/b.png)")).not.toContain("data-row");
  });

  it("drops a bad address from a row", () => {
    const html = renderMarkdown("![](/a.png)\n![x](javascript:alert(1))");
    expect(html).not.toContain("javascript");
    expect(html).not.toContain("data-row");
  });
});

describe("videos", () => {
  const url = "https://youtu.be/1A15sdip4hE?si=x&t=90";

  it("embeds a YouTube link alone on its line", () => {
    const html = renderMarkdown(`see\n\n${url}\n\nbye`);
    expect(html).toContain('<figure><iframe src="https://www.youtube-nocookie.com/embed/1A15sdip4hE?start=90" title="YouTube video"');
    expect(renderMarkdown(`see [this](${url}) run`)).not.toContain("iframe");
    expect(renderMarkdown(`[my run](${url})`)).not.toContain("iframe");
  });

  it("takes a size, text, and a photo beside it", () => {
    expect(renderMarkdown(`![game 1 | a win](${url} 50%)`)).toMatch(
      /^<figure style="--size:50%"><p data-above>game 1<\/p><iframe [^>]*title="game 1: a win".*<figcaption>a win<\/figcaption>/,
    );
    expect(renderMarkdown(`${url}\n![](/a-1-800x800.webp)`)).toContain(
      "--columns:minmax(0,1.778fr) minmax(0,1.000fr)",
    );
  });

  it("is a picture in the editor, quotes and lists included", () => {
    for (const body of [url, `> ${url}`, `- one\n  - two\n  ${url}`]) {
      const html = renderMarkdown(body, true);
      expect(html).not.toContain("iframe");
    }
    expect(renderMarkdown(url, true)).toContain("https://i.ytimg.com/vi/1A15sdip4hE/hqdefault.jpg");
  });

  it("leaves the link out of previews", () => {
    expect(toPlainText(`one\n\n${url}\n\ntwo`)).toBe("one two");
  });
});

it("renders a link in a photo's caption without losing the photo", () => {
  const html = renderMarkdown("![from [this](https://x.com) post](/a.png)");
  expect(html).toContain('<img src="/a.png" alt="from this post"');
  expect(html).toContain('<figcaption>from <a href="https://x.com"');
});
