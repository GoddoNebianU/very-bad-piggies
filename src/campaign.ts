import { t } from "./i18n";
import { CHAPTERS, CHAPTER_LEVELS, LEVELS, isLevelUnlocked } from "./levels";

export const starSvg = (filled: boolean) =>
  `<svg class="star ${filled ? "is-filled" : ""}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.95 5.98 6.6.96-4.78 4.66 1.13 6.58L12 17.57l-5.9 3.11 1.13-6.58L2.45 9.44l6.6-.96z"/></svg>`;

const lock = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="4" y="9" width="16" height="13" rx="4" fill="currentColor"/><circle cx="12" cy="15" r="2" fill="var(--paper)"/></svg>`;

type Progress = Record<string, number>;
const nextLevel = (progress: Progress) => LEVELS.findIndex((level, index) =>
  isLevelUnlocked(index, progress) && !Object.hasOwn(progress, level.id));

export function currentChapter(progress: Progress): number {
  const level = LEVELS[nextLevel(progress)] ?? LEVELS[LEVELS.length - 1];
  return CHAPTERS.findIndex(chapter => chapter.levelIds.includes(level.id));
}

export function renderChapter(deck: HTMLElement, chapterIndex: number, progress: Progress) {
  const chapter = CHAPTERS[chapterIndex];
  const active = nextLevel(progress);
  const total = LEVELS.reduce((sum, entry) => sum + (progress[entry.id] ?? 0), 0);
  const levels = CHAPTER_LEVELS(chapter.id);
  const stars = levels.reduce((sum, entry) => sum + (progress[entry.level.id] ?? 0), 0);
  const cards = levels.map(({ level, index }) => {
    const unlocked = isLevelUnlocked(index, progress);
    const current = index === active;
    const earned = progress[level.id] ?? 0;
    const action = t(current ? (index ? "level.actionCurrent" : "level.startGame") : "level.actionDone");
    const status = unlocked ? t("level.bestStatus", { stars: earned, action }) : t("level.lockedStatus");
    const name = t(level.nameKey);
    const blurb = t(level.blurbKey);
    return `<button type="button" class="level-card${current ? " is-current" : ""}" data-level="${index}"
      ${unlocked ? "" : "disabled"} aria-label="${t("level.cardAria", { n: index + 1, name, blurb, status })}">
      <span class="level-num">${String(index + 1).padStart(2, "0")}</span>
      <span class="level-main">
        <span class="level-name">${name}</span>
        <span class="level-desc">${blurb}</span>
      </span>
      ${!unlocked ? lock : current ? `<span class="level-go">${action} <span aria-hidden="true">▶</span></span>`
        : `<span class="star-row">${[0,1,2].map(i => starSvg(i < earned)).join("")}</span>`}
    </button>`;
  });
  const pages = CHAPTERS.map((c, i) =>
    `<button type="button" data-chapter="${i}" aria-pressed="${chapterIndex === i}"
       aria-label="${t("chapter.index", { n: i + 1 })} · ${t(c.nameKey)}" title="${t(c.nameKey)}">${i + 1}</button>`);
  deck.innerHTML = `
    <div class="deck-head">
      <h2 id="deckTitle">${t("menu.deckTitle")}</h2>
      <span id="deckNote" aria-label="${t("menu.campaignStars", { got: total, max: LEVELS.length * 3 })}">${starSvg(true)} ${total} / ${LEVELS.length * 3}</span>
    </div>
    <div class="zone-head">
      <div>
        <span class="zone-index">${t("chapter.index", { n: chapterIndex + 1 })}</span>
        <h3>${t(chapter.nameKey)}</h3>
      </div>
      <strong>${t("chapter.stars", { got: stars, max: levels.length * 3 })}</strong>
    </div>
    <div class="zone-track">${cards.join("")}</div>
    <nav class="chapter-nav" aria-label="${t("menu.deckTitle")}">${pages.join("")}</nav>`;
}
