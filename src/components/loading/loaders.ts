/** The loading animations on offer. Preview them all at /lab/loaders. */
export const LOADERS = [
  {
    id: "orbit",
    name: "orbit",
    blurb:
      "the three dots became a track: two planets swing tile to tile on the beat, turn around at the end and come back.",
  },
  {
    id: "lanes",
    name: "four lanes",
    blurb: "a four-key chart scrolling down to the receptors.",
  },
  {
    id: "approach",
    name: "approach circles",
    blurb: "the dots as 1-2-3 hit circles, each ring closing in before the tap.",
  },
  {
    id: "deal",
    name: "the deal",
    blurb: "a tiến lên straight fanned out of the deck and flipped face up.",
  },
  {
    id: "ducks",
    name: "ducks",
    blurb: "the original wave, but the dots are the desk ducks out for a swim.",
  },
] as const;

export type LoaderId = (typeof LOADERS)[number]["id"];

/** The one the site shows while it loads. */
export const ACTIVE_LOADER: LoaderId = "orbit";
