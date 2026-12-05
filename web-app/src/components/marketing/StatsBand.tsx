import { useEffect, useState, type ReactNode } from "react";
import { usePublicStats } from "../../hooks/useMarketing";
import { useSeen } from "./home/Showcases";

const number = new Intl.NumberFormat("en-US");

/** Whether the visitor asked for reduced motion, or the page cannot animate. */
const stillPage = (): boolean =>
  typeof requestAnimationFrame === "undefined" ||
  (typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/** Counts from 0 to `target` over `ms` once `active`, easing out; the target at once without motion. */
export function useCountUp(target: number, active: boolean, ms = 1400): number {
  const [value, setValue] = useState(0);
  const [still] = useState(stillPage);
  useEffect(() => {
    if (!active || still) return undefined;
    let frame = 0;
    /* Timed from the first frame, whose clock may differ from performance.now(). */
    let start: number | undefined;
    const tick = (now: number): void => {
      start ??= now;
      const progress = Math.min(1, (now - start) / ms);
      setValue(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [target, active, ms, still]);
  return still ? target : value;
}

function Stat({
  label,
  value,
  active,
}: {
  label: string;
  value: number;
  active: boolean;
}): ReactNode {
  const shown = useCountUp(value, active);
  return (
    <div className="flex flex-col items-center gap-1 rounded-panel bg-white/70 px-8 py-6 shadow-soft">
      <dt className="text-lg text-muted">{label}</dt>
      <dd className="font-display text-6xl font-semibold text-primary tabular-nums">
        {number.format(shown)}
      </dd>
    </div>
  );
}

/** Letter totals from `GET /v1/stats` (issue #95), counting up as they scroll into view; nothing shows while loading. */
export function StatsBand(): ReactNode {
  const stats = usePublicStats();
  const [ref, seen] = useSeen();
  if (!stats.isSuccess) return null;
  return (
    <dl ref={ref} className="mx-auto grid max-w-4xl gap-6 px-4 py-16 sm:grid-cols-2">
      <Stat label="Letters written" value={stats.data.lettersWritten} active={seen} />
      <Stat label="Letters shared" value={stats.data.lettersShared} active={seen} />
    </dl>
  );
}
