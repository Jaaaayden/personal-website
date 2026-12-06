import Image from "next/image";
import {
  GALLERY,
  GALLERY_SECTIONS,
  type GalleryTag,
} from "@/content/gallery";
import GalleryTrack from "./GalleryTrack";
import styles from "./tabs.module.css";

/** Anchors the bio's hobby links jump to. */
const SECTION_IDS: Record<GalleryTag, string> = {
  food: "good-eats",
  places: "cool-places",
  achievements: "achievements",
};

const EMPTY_HINTS: Record<GalleryTag, string> = {
  food: "🍜",
  places: "🌊",
  achievements: "🏆",
};

const TAGS = Object.keys(GALLERY_SECTIONS) as GalleryTag[];
/** Filtered once: a fresh array each render would restart every strip. */
const ITEMS_BY_TAG = Object.fromEntries(
  TAGS.map((tag) => [tag, GALLERY.filter((item) => item.tag === tag)]),
) as Record<GalleryTag, typeof GALLERY>;

/**
 * Photo wall grouped into food / places / achievements sections. Food and
 * places render as draggable parallax tracks; achievements stays a grid.
 */
export default function GalleryGrid() {
  return (
    <div className={styles.galleryStack}>
      {TAGS.map((tag) => {
        const items = ITEMS_BY_TAG[tag];
        if (tag !== "achievements") {
          return (
            <div key={tag} id={SECTION_IDS[tag]} className={styles.gallerySection}>
              <h3 className={styles.subheading}>{GALLERY_SECTIONS[tag]}</h3>
              <GalleryTrack items={items} emptyHint={EMPTY_HINTS[tag]} />
            </div>
          );
        }
        return (
          <div key={tag} id={SECTION_IDS[tag]} className={styles.gallerySection}>
            <h3 className={styles.subheading}>{GALLERY_SECTIONS[tag]}</h3>
            <div className={styles.galleryGrid}>
              {items.map((item) => {
                const [w, h] = item.aspect?.split("/").map(Number) ?? [];
                const ratio = w && h ? w / h : 1;
                return (
                <a
                  key={item.src}
                  href={item.src}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.galleryItem}
                  style={{ "--tile-ratio": ratio } as React.CSSProperties}
                >
                  <span
                    className={`card ${styles.galleryTile}`}
                    style={
                      item.aspect ? { aspectRatio: item.aspect } : undefined
                    }
                  >
                    <Image
                      src={item.src}
                      alt={item.caption}
                      fill
                      sizes="(max-width: 640px) 95vw, 900px"
                      className={styles.galleryImg}
                      style={
                        item.focus ? { objectPosition: item.focus } : undefined
                      }
                    />
                  </span>
                  <span className={`${styles.galleryCaption} mono text-dim`}>
                    {item.caption}
                  </span>
                </a>
                );
              })}
              {items.length === 0 &&
                Array.from({ length: 3 }, (_, i) => (
                  <div key={i} className={styles.galleryItem}>
                    <span
                      className={`card ${styles.galleryTile} ${styles.galleryEmpty}`}
                    >
                      <span aria-hidden>{EMPTY_HINTS[tag]}</span>
                    </span>
                  </div>
                ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
