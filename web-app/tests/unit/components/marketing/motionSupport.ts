import { vi } from "vitest";

/** Observers created through the mock, with a way to report their targets as in view. */
export const observers: MockObserver[] = [];

export class MockObserver {
  readonly targets = new Set<Element>();
  constructor(private readonly callback: IntersectionObserverCallback) {
    observers.push(this);
  }
  observe(target: Element): void {
    this.targets.add(target);
  }
  unobserve(target: Element): void {
    this.targets.delete(target);
  }
  disconnect(): void {
    this.targets.clear();
  }
  /** Reports every target, or the given ones, as intersecting or not. */
  report(isIntersecting = true, targets: Element[] = [...this.targets]): void {
    this.callback(
      targets.map((target) => ({ target, isIntersecting }) as IntersectionObserverEntry),
      this as unknown as IntersectionObserver,
    );
  }
}

/** Installs the observer mock and a `matchMedia` answering reduced motion as asked. */
export function stubMotion({ reduced = false, observer = true } = {}): void {
  observers.length = 0;
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("reduce"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
  vi.stubGlobal("IntersectionObserver", observer ? MockObserver : undefined);
}
