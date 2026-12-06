import ProjectsGrid from "./ProjectsGrid";
import styles from "./tabs.module.css";

export default function WorkTab() {
  return (
    <div>
      <div className={styles.subheadingRow}>
        <h3 className={styles.subheading}>pinned projects</h3>
        {/* Reads "there are games down here"; only "games" shows at rest. */}
        <a href="#games" className={`${styles.gamesJump} mono`}>
          <span className={styles.gamesJumpMore}>there are </span>
          games
          <span className={styles.gamesJumpMore}> down here</span>
          <span className={styles.gamesJumpArrow} aria-hidden>
            ↓
          </span>
        </a>
      </div>
      <ProjectsGrid />
    </div>
  );
}
