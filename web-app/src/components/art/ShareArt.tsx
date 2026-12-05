import type { ReactNode } from "react";

/** A link chain or a QR code, drawn for the share cards. */
export function ShareArt({ kind }: { kind: "link" | "qr" }): ReactNode {
  return (
    <div aria-hidden="true" className="mt-auto flex justify-center pt-4">
      {kind === "link" ? (
        <svg viewBox="0 0 120 64" className="w-36">
          <rect
            x="6"
            y="16"
            width="60"
            height="32"
            rx="16"
            fill="none"
            stroke="var(--color-coral)"
            strokeWidth="7"
          />
          <rect
            x="54"
            y="16"
            width="60"
            height="32"
            rx="16"
            fill="none"
            stroke="var(--color-rose)"
            strokeWidth="7"
          />
        </svg>
      ) : (
        <svg
          viewBox="0 0 21 21"
          className="w-28 rounded-control bg-white p-1.5 shadow-soft"
          shapeRendering="crispEdges"
        >
          {QR.map(([x, y]) => (
            <rect
              key={`${String(x)}-${String(y)}`}
              x={x}
              y={y}
              width="1"
              height="1"
              fill="var(--color-ink)"
            />
          ))}
        </svg>
      )}
    </div>
  );
}

/** A small QR-like pattern: three finder squares and scattered modules. */
const QR: readonly (readonly [number, number])[] = (() => {
  const cells: [number, number][] = [];
  for (const [ox, oy] of [
    [0, 0],
    [14, 0],
    [0, 14],
  ] as const) {
    for (let x = 0; x < 7; x += 1)
      for (let y = 0; y < 7; y += 1) {
        const edge = x === 0 || y === 0 || x === 6 || y === 6;
        const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        if (edge || core) cells.push([ox + x, oy + y]);
      }
  }
  for (let x = 8; x < 21; x += 1)
    for (let y = 0; y < 21; y += 1) {
      if ((x * 7 + y * 13) % 5 < 2 && !(x >= 14 && y < 7)) cells.push([x, y]);
    }
  for (let x = 0; x < 8; x += 1)
    for (let y = 8; y < 14; y += 1) if ((x * 11 + y * 3) % 4 === 0) cells.push([x, y]);
  return cells;
})();
