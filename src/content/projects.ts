export const LANGUAGE_COLORS = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572a5",
  Rust: "#84a1de",
  React: "#61dafb",
  PostgreSQL: "#336791",
  MongoDB: "#47a248",
  Supabase: "#3ecf8e",
  SQLite: "#0f80cc",
} as const;

export interface Project {
  name: string;
  description: string;
  url: string;
  tags: (keyof typeof LANGUAGE_COLORS)[];
  /**
   * A picture that floats beside the cursor while the card is hovered (and
   * sits inside the card on touch screens, which can't hover). Usually a
   * screenshot of the page the card links to.
   */
  preview?: {
    /** Path under public/, e.g. "/projects/venu-win.webp". */
    src: string;
    alt: string;
    caption: string;
    /** The picture's shape, e.g. "16 / 10". */
    aspect: string;
  };
}

export const PROJECTS: Project[] = [
  {
    name: "Bruinwalk",
    description:
      "Rate your wonderful professors and find new courses at UCLA. 3,000+ daily users.",
    url: "https://bruinwalk.com",
    tags: ["Python", "PostgreSQL"],
    preview: {
      src: "/projects/bruinwalk.webp",
      alt: "The Bruinwalk home page: a search box above links to classes, professors, apartments and BruinLife",
      caption: "bruinwalk.com",
      aspect: "16 / 10",
    },
  },
  {
    name: "K-12 Food Procurement",
    description: "Helping 100+ school districts in California stop overpaying for identical food products.",
    url: "https://thorsight.org",
    tags: ["Python", "Supabase"],
    preview: {
      src: "/projects/thorsight.webp",
      alt: "The Thorsight home page: turn school food purchasing data into budget savings",
      caption: "thorsight.org",
      aspect: "16 / 10",
    },
  },
  {
    name: "VenU",
    description:
      "One tap, the right help, in your language: venue help for LA28 visitors, matched with volunteers who speak their language.",
    url: "https://venu-la28.vercel.app/",
    tags: ["TypeScript", "Supabase"],
    preview: {
      src: "/projects/venu-win.webp",
      alt: "The VenU team beside a slide announcing VenU as the Most Innovative Design & Engineering winner at Innovate@UCLA",
      caption: "most innovative design & engineering @ innovate@ucla",
      aspect: "3 / 2",
    },
  },
  {
    name: "PokerNow Tracker",
    description: "Live PokerNow HUD that shows what your opponent has shown up with in this exact spot.",
    url: "https://github.com/Jaaaayden/pnt-dist",
    tags: ["Python", "JavaScript", "SQLite"],
    preview: {
      src: "/projects/pokernow-hud.webp",
      alt: "The HUD panel: two players at the table, each with exploit tags and stats for tonight beside lifetime",
      caption: "the hud, in chrome's side panel",
      aspect: "16 / 10",
    },
  },
  {
    name: "Hobbify",
    description: "Go from 'I want to get into snowboarding for under $300 in LA' to a starter kit made up of secondhand listings on Facebook Marketplace/OfferUp.",
    url: "https://youtu.be/u6DL072I54w?si=mFd6_7xemgjwx1-c",
    tags: ["React", "MongoDB"],
    preview: {
      src: "/projects/hobbify.webp",
      alt: "Hobbify asking what you are getting into, with a snowboarding request typed in",
      caption: "from the la hacks 2026 demo",
      aspect: "1280 / 632",
    },
  },
  {
    name: "BrainTease",
    description: "Google extension that allows you to solve chess puzzles and watch videos during LLM thinking!",
    url: "https://chromewebstore.google.com/detail/braintease/kbemolfghfobhaggbdaafkfoajfnfonk",
    tags: ["JavaScript"],
    preview: {
      src: "/projects/braintease-streak.webp",
      alt: "BrainTease full screen: a chess puzzle with a streak of 7 beside it while ChatGPT answers",
      caption: "a chess puzzle while the llm thinks",
      aspect: "16 / 10",
    },
  },
];
