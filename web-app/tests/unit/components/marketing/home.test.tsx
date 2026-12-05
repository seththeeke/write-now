import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { motionValue } from "motion/react";
import type * as MotionModule from "motion/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Heart } from "../../../../src/components/art/Doodles";
import { ClosingBand, FlightPath } from "../../../../src/components/marketing/home/Bands";
import { HeroScene } from "../../../../src/components/marketing/home/HeroScene";
import {
  CAN_ANIMATE,
  reveal,
  useRevealObserver,
} from "../../../../src/components/marketing/home/reveal";
import {
  ImportDemo,
  ShareShowcase,
  UnlockDemo,
} from "../../../../src/components/marketing/home/Showcases";
import {
  ExamplesFan,
  FannedLetter,
  StepsTimeline,
} from "../../../../src/components/marketing/home/StorySections";
import { useCountUp } from "../../../../src/components/marketing/StatsBand";
import { renderWithServices, fakeServices } from "../../support/render";
import { observers, stubMotion } from "./motionSupport";

const reduced = vi.hoisted(() => ({ value: false }));
vi.mock("motion/react", async (actual) => ({
  ...(await actual<typeof MotionModule>()),
  useReducedMotion: () => reduced.value,
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  reduced.value = false;
  document.documentElement.classList.remove(CAN_ANIMATE);
});

describe("scroll reveals", () => {
  it("describe a reveal with its delay and resting transform", () => {
    expect(reveal("fan-left", 120, "rotate(-7deg)")).toEqual({
      "data-reveal": "fan-left",
      style: { "--reveal-delay": "120ms", "--reveal-rest": "rotate(-7deg)" },
    });
    expect(reveal().style).toMatchObject({ "--reveal-rest": "none" });
  });

  it("mark the page, reveal elements in view, watch new ones, and clean up", async () => {
    stubMotion();
    const first = document.createElement("div");
    first.dataset["reveal"] = "rise";
    document.body.append(first);
    const { unmount } = renderHook(() => {
      useRevealObserver();
    });
    expect(document.documentElement).toHaveClass(CAN_ANIMATE);
    const observer = observers[0];
    observer?.report(false);
    expect(first).not.toHaveClass("is-in");
    const later = document.createElement("div");
    later.dataset["reveal"] = "pop";
    await act(async () => {
      document.body.append(later);
      await Promise.resolve();
    });
    observer?.report(true);
    expect(first).toHaveClass("is-in");
    expect(later).toHaveClass("is-in");
    unmount();
    expect(document.documentElement).not.toHaveClass(CAN_ANIMATE);
    first.remove();
    later.remove();
  });

  it("leave everything visible with reduced motion or without an observer", () => {
    stubMotion({ reduced: true });
    renderHook(() => {
      useRevealObserver();
    });
    expect(document.documentElement).not.toHaveClass(CAN_ANIMATE);
    stubMotion({ observer: false });
    renderHook(() => {
      useRevealObserver();
    });
    expect(document.documentElement).not.toHaveClass(CAN_ANIMATE);
  });
});

describe("home page scenes", () => {
  it.each([false, true])(
    "draw the hero, examples, steps and bands (reduced motion %s)",
    (still) => {
      reduced.value = still;
      stubMotion({ reduced: still });
      renderWithServices(
        <>
          <HeroScene />
          <ExamplesFan />
          <StepsTimeline />
          <ClosingBand />
          <svg>
            <FlightPath />
          </svg>
        </>,
        fakeServices(),
      );
      expect(
        screen.getByRole("heading", { level: 1, name: "Write a letter worth keeping" }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole("article")).toHaveLength(3);
      expect(screen.getByText("Step 4")).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Someone would love a letter from you" }),
      ).toBeInTheDocument();
    },
  );

  it("type the code into the sealed envelope once it scrolls into view, and open it", () => {
    vi.useFakeTimers();
    stubMotion();
    render(<UnlockDemo />);
    expect(document.querySelectorAll(".bg-blush")).toHaveLength(0);
    act(() => {
      observers.at(-1)?.report(false);
      observers.at(-1)?.report(true);
    });
    for (let key = 0; key < 8; key += 1) {
      act(() => {
        vi.advanceTimersByTime(160);
      });
    }
    expect(screen.getByText("Dear Jo,").parentElement).toHaveClass("-translate-y-10");
  });

  it("show the share cards and the photo import at once with reduced motion", () => {
    stubMotion({ reduced: true });
    render(
      <>
        <ShareShowcase />
        <ImportDemo />
        <Heart outline className="w-4" />
      </>,
    );
    expect(screen.getByRole("heading", { name: "By QR code" })).toBeInTheDocument();
    expect(screen.getByText("Love, Sam")).toBeInTheDocument();
    expect(screen.getByText("K")).toHaveClass("bg-blush");
  });
});

describe("count up", () => {
  it("reaches its target at once with reduced motion, and counts there otherwise", async () => {
    stubMotion({ reduced: true });
    expect(renderHook(() => useCountUp(500, true)).result.current).toBe(500);
    stubMotion();
    const { result } = renderHook(() => useCountUp(500, true, 50));
    expect(result.current).toBe(0);
    await vi.waitFor(() => {
      expect(result.current).toBe(500);
    });
    const idle = renderHook(() => useCountUp(500, false));
    expect(idle.result.current).toBe(0);
  });
});

describe("rendered once", () => {
  it("keeps the closing call to action reachable", () => {
    renderWithServices(<ClosingBand />, fakeServices());
    fireEvent.click(screen.getByRole("link", { name: "Start writing" }));
    expect(screen.getByRole("link", { name: "Start writing" })).toHaveAttribute("href", "/signup");
  });
});

describe("story section fallbacks", () => {
  it("draw a step without its own art, and nothing for a letter past the examples", () => {
    const steps = Array.from({ length: 5 }, (_, index) => ({
      title: `Step title ${String(index)}`,
      text: "Text",
    }));
    render(<StepsTimeline steps={steps} />);
    expect(screen.getByText("Step 5")).toBeInTheDocument();
    const progress = motionValue(0);
    const { container } = render(
      <ul>
        <FannedLetter index={9} progress={progress} />
      </ul>,
    );
    expect(container.querySelector("li")).toBeNull();
  });
});
