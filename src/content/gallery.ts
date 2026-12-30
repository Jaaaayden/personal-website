export type GalleryTag = "food" | "places" | "achievements";

export const GALLERY_SECTIONS: Record<GalleryTag, string> = {
  food: "good eats",
  places: "cool places",
  achievements: "random achievements",
};

export interface GalleryItem {
  /** Path under public/, e.g. "/gallery/kbbq.jpg". */
  src: string;
  caption: string;
  tag: GalleryTag;
  /** Landscape shots in the food/places tracks get a wider 4:3 tile. */
  wide?: boolean;
  /**
   * Achievements only: the tile's shape (e.g. "1284 / 2778"). Use the
   * image's native ratio to show it uncropped, or a smaller window's ratio
   * (with `focus` aiming it) to trim chrome off a screenshot.
   */
  aspect?: string;
  /** CSS object-position steering an achievement crop, e.g. "center 14%". */
  focus?: string;
}

export const GALLERY: GalleryItem[] = [
  // good eats, grouped by kind of place
  // ucla: dining halls, then ackerman
  { src: "/gallery/feast.webp", caption: "feast's first day open as a dining hall (again) :D", tag: "food" },
  { src: "/gallery/w-bplate.webp", caption: "best mashed i've ever had - ty bplate", tag: "food" },
  { src: "/gallery/gobbled.webp", caption: "12 minutes to eat that last pic btw", tag: "food" },
  {
    src: "/gallery/ackerman-cf.webp",
    caption: "sooo good",
    tag: "food",
  },
  // food trucks
  {
    src: "/gallery/bittie-bitez.webp",
    caption: "(U)(C)(L)ong (A)hh lines (it was gas)",
    tag: "food",
  },
  { src: "/gallery/smile.webp", caption: "oh how i'll miss you food trucks", tag: "food" },
  // vietnam: hotel breakfast, then eating out
  {
    src: "/gallery/bplate-omelette-still.webp",
    caption: "bplate omelette still > this",
    tag: "food",
  },
  {
    src: "/gallery/holy-presentation.webp",
    caption: "holy presentation",
    tag: "food",
  },
  {
    src: "/gallery/under-two-dollars.webp",
    caption: "<$2 for this greatness",
    tag: "food",
  },
  {
    src: "/gallery/coconut-ice-cream.webp",
    caption: "coconut ice cream thingy",
    tag: "food",
  },
  {
    src: "/gallery/banh-xeo.webp",
    caption: "michelin bánh xèo",
    tag: "food",
  },
  // sushi
  {
    src: "/gallery/blufish.webp",
    caption: "blufish my beloved",
    tag: "food",
  },
  {
    src: "/gallery/here-fishy-fishy.webp",
    caption: "here fishy fishy - genuinely the greatest fish:rice ratio i've ever seen",
    tag: "food",
  },
  { src: "/gallery/gotos.webp", caption: "my gotos", tag: "food", wide: true },
  // kbbq and hotpot
  {
    src: "/gallery/ayce.webp",
    caption: "ayce with big backs",
    tag: "food",
    wide: true,
  },
  {
    src: "/gallery/first-hotpot.webp",
    caption: "first ever hotpot pic",
    tag: "food",
  },
  {
    src: "/gallery/century-city-haidilao.webp",
    caption: "haidilao run during finals week",
    tag: "food",
  },
  {
    src: "/gallery/san-diego-haidilao.webp",
    caption: "more haidilao but receipt edition",
    tag: "food",
  },
  {
    src: "/gallery/sf-somewhere.webp",
    caption: "might not have won cal hacks but ate good",
    tag: "food",
  },
  // everything else
  { src: "/gallery/first-time-steak.webp", caption: "first time steak", tag: "food" },
  { src: "/gallery/joes.webp", caption: "joe's ny slice was worth the line", tag: "food" },
  { src: "/gallery/pasta.webp", caption: "'the method' - landon", tag: "food" },
  {
    src: "/gallery/burritos.webp",
    caption: "burritos with big backs",
    tag: "food",
    wide: true,
  },
  // the bruinwalk dinner and its neighbours, then the closer
  {
    src: "/gallery/simple-beef-fried-rice.webp",
    caption: "i love fried rice",
    tag: "food",
  },
  { src: "/gallery/yummy-eggs.webp", caption: "yummy eggs", tag: "food" },
  { src: "/gallery/izakaya-kopan.webp", caption: "ty jose for treating bruinwalk to the best westwood food", tag: "food" },
  {
    src: "/gallery/pancake-house-omelette.webp",
    caption: "pancake house omelette chef's kiss",
    tag: "food",
  },
  {
    src: "/gallery/good-ol-dennys.webp",
    caption: "but regardless of whether it's a nice restaurant or a denny's, food only hits when you got good company",
    tag: "food",
  },

  // cool places, grouped by where they are
  // vietnam
  {
    src: "/gallery/cable-cars.webp",
    caption: "cable cars",
    tag: "places",
  },
  {
    src: "/gallery/dai-noi.webp",
    caption: "Đại Nội",
    tag: "places",
    wide: true,
  },
  {
    src: "/gallery/more-dai-noi.webp",
    caption: "moreeee Đại Nội",
    tag: "places",
    wide: true,
  },
  {
    src: "/gallery/go-karting.webp",
    caption: "go karting vs. seasoned veteran motorcyclists",
    tag: "places",
  },
  {
    src: "/gallery/cathedral-lights.webp",
    caption: "cathedral lighting is pretty cool",
    tag: "places",
  },
  {
    src: "/gallery/saigon-views.webp",
    caption: "saigon views",
    tag: "places",
    wide: true,
  },
  {
    src: "/gallery/independence-palace.webp",
    caption: "independence palace",
    tag: "places",
  },
  // new york
  { src: "/gallery/central-park.webp", caption: "central park", tag: "places" },
  {
    src: "/gallery/statue-of-liberty.webp",
    caption: "statue of liberty",
    tag: "places",
  },
  { src: "/gallery/uss-growler.webp", caption: "uss growler", tag: "places" },
  // los angeles
  {
    src: "/gallery/griffith.webp",
    caption: "griffith observatory",
    tag: "places",
  },
  // the bay
  {
    src: "/gallery/palace-of-fine-arts.webp",
    caption: "palace of fine arts",
    tag: "places",
  },
  {
    src: "/gallery/blurry-but-nice.webp",
    caption: "blurry but i thought it still looked cool",
    tag: "places",
  },
  // the retreat
  { src: "/gallery/retreat.webp", caption: "ai safety retreat", tag: "places" },
  {
    src: "/gallery/peace.webp",
    caption: "imagine waking up to that view",
    tag: "places",
    wide: true,
  },
  // not a place
  {
    src: "/gallery/just-a-rubber-duck.webp",
    caption: "not really a place but oh wow big rubber duck",
    tag: "places",
  },

  // random achievements
  {
    src: "/gallery/number-1-in-2020.webp",
    caption: "might be too washed to hit top 500 nowadays but 12 y/o me was good at brawl stars </3",
    tag: "achievements",
    aspect: "2436 / 1125",
  },
  {
    src: "/gallery/geex-mouse.webp",
    caption: "won the ucla geex brawl stars tournament :D",
    tag: "achievements",
    aspect: "1150 / 1600",
  },
  {
    src: "/gallery/chess-pb.webp",
    caption: "not really a flex but need to post it here to motivate me to hit 40",
    tag: "achievements",
    // window from "New Record!" through the puzzle grid — no status bar,
    // no Play Again button
    aspect: "1284 / 2050",
    focus: "center 14%",
  },
  {
    src: "/gallery/tuyu-77.webp",
    caption: "#77 tuyu listener worldwide",
    tag: "achievements",
    aspect: "1080 / 1920",
  },
  {
    src: "/gallery/puzzles-2k.webp",
    caption: "9/23/26 2K puzzles!",
    tag: "achievements",
    aspect: "1284 / 1213",
  },
];
