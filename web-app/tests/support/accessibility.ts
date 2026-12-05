import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

const WCAG = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

/** Fails on any WCAG 2.2 AA violation axe finds on the page as it stands. */
export async function expectAccessible(page: Page): Promise<void> {
  /*
   * Colors are measured at rest, as a reader sees them once a section settles:
   * every reveal is held in its final state, whenever scripts mark the page, and
   * other timed animations run out, for at most five seconds. Scroll-linked ones
   * never finish.
   */
  await page.addStyleTag({
    content:
      "[data-reveal] { opacity: 1 !important; transform: var(--reveal-rest, none) !important; transition: none !important; }",
  });
  await page.evaluate(async () => {
    const settling = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === "running" &&
          animation.timeline === document.timeline &&
          animation.effect?.getComputedTiming().endTime !== Infinity,
      )
      .map((animation) => animation.finished.catch(() => undefined));
    await Promise.race([
      Promise.all(settling),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
  });
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
}

/** Fails when the page scrolls sideways, which a 320 pixel layout must never do. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}
