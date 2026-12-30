import type { Metadata } from "next";
import styles from "../../blog/blog.module.css";

export const metadata: Metadata = {
  title: "BrainTease privacy · Jayden Le",
  description: "What the BrainTease Chrome extension reads, saves and sends.",
};

// The Chrome Web Store listing and the extension itself link here, so the
// address has to stay. Change the text whenever the extension's behavior does.
export default function BrainTeasePrivacy() {
  return (
    <main className={styles.main}>
      <article>
        <header className={styles.postHeader}>
          <h1 className={styles.title}>BrainTease privacy</h1>
          <time dateTime="2026-12-30" className={`${styles.date} mono`}>
            last changed December 30, 2026
          </time>
        </header>
        <div className={styles.prose}>
          <p>
            <strong>In short:</strong> BrainTease has no server and no account.
            It does not collect, sell or share what you do or write.
          </p>

          <h2>What it reads</h2>
          <p>
            Only after you agree, and only on ChatGPT, Claude, Gemini, Grok and
            Perplexity:
          </p>
          <ul>
            <li>whether an answer is being written, from the page itself</li>
            <li>the last message, to see whether it asks you something</li>
            <li>
              the text you selected or the last answer, when you press
              &ldquo;Make cards&rdquo;
            </li>
          </ul>
          <p>
            None of this text leaves your browser. Only the cards you keep are
            saved.
          </p>

          <h2>What it saves in your browser</h2>
          <p>
            Your settings, flashcards, scores and streak, chess level, puzzles
            in progress with the id of their chat, the videos you have seen,
            and a chess username if you link one. Chrome may sync the settings
            between your own devices. Removing the extension removes all of it.
          </p>

          <h2>What goes out, and when</h2>
          <ul>
            <li>
              <strong>Lichess:</strong> a request for the public puzzle of the
              day, normally once a day, if that setting is on.
            </li>
            <li>
              <strong>Chess.com or Lichess:</strong> the username you type in,
              to read its public ratings, at most once a day until you unlink
              it.
            </li>
            <li>
              <strong>YouTube:</strong> its player loads if you choose videos,
              under YouTube&rsquo;s own privacy policy. It can see which chat
              site you are on, not which chat.
            </li>
            <li>
              <strong>YouTube or Instagram:</strong> their own page opens if you
              choose the feed window.
            </li>
          </ul>
          <p>
            These sites see your IP address, as with any visit. BrainTease tells
            them nothing about your chats.
          </p>

          <h2>Limited use</h2>
          <p>
            BrainTease&rsquo;s use of information follows the Chrome Web Store
            User Data Policy, including the Limited Use requirements.
          </p>

          <h2>Questions</h2>
          <p>
            <a href="mailto:jaydenmakesextensions@gmail.com">
              jaydenmakesextensions@gmail.com
            </a>
          </p>
        </div>
      </article>
    </main>
  );
}
