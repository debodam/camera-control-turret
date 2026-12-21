import { useLayoutEffect, useRef, useState } from "react";
import { stadia } from "./stadia";

// Sizes from DESIGN.md section 4 "Reticle". Tick and label details from zoom-ads.reference.html.
const ARM_FROM = 14;
const ARM_TO = 54;
const BOX = 6; // half of the 12 px box
const CORNER = 3;
const TICK = 6; // half of the 12 px tick
const LABEL_GAP = 6;
const FONT = 11; // --size-mono
const CHAR_W = FONT * 0.6; // JetBrains Mono's advance is 0.6 em

/** The camera reticle. Shown at every zoom level. `zoom` is the digital level shown. */
export function Reticle({ hfov, zoom = 1 }: { hfov: number | null; zoom?: number }) {
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = svg.current!;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize({ width, height });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return; // tests
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const { width, height } = size;
  const x = width / 2;
  const y = height / 2;
  const marks = hfov && width ? (stadia(width, hfov, zoom)?.marks ?? []) : [];
  // A mark is dropped if its label wouldn't fit inside the feed.
  const labelW = (deg: number) => `${deg}°`.length * CHAR_W;
  const across = marks.filter(({ deg, px }) => px + labelW(deg) / 2 <= x);
  const down = marks.filter(
    ({ deg, px }) => px + FONT / 2 <= y && TICK + LABEL_GAP + labelW(deg) <= x,
  );

  const lines = [
    // Arms
    `M${x - ARM_TO} ${y}H${x - ARM_FROM}M${x + ARM_FROM} ${y}H${x + ARM_TO}`,
    `M${x} ${y - ARM_TO}V${y - ARM_FROM}M${x} ${y + ARM_FROM}V${y + ARM_TO}`,
  ].join("");
  const fine = [
    // Corner brackets of the open centre
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map(
        (sy) =>
          `M${x + sx * BOX} ${y + sy * (BOX - CORNER)}V${y + sy * BOX}H${x + sx * (BOX - CORNER)}`,
      ),
    ),
    // Stadia ticks
    ...across.flatMap(({ px }) => [
      `M${x - px} ${y - TICK}V${y + TICK}`,
      `M${x + px} ${y - TICK}V${y + TICK}`,
    ]),
    ...down.flatMap(({ px }) => [
      `M${x - TICK} ${y - px}H${x + TICK}`,
      `M${x - TICK} ${y + px}H${x + TICK}`,
    ]),
  ].join("");
  const labels = [
    ...across.flatMap(({ deg, px }) => [
      { key: `l${deg}`, x: x - px, y: y - TICK - LABEL_GAP, anchor: "middle" as const, text: `${deg}°` },
      { key: `r${deg}`, x: x + px, y: y - TICK - LABEL_GAP, anchor: "middle" as const, text: `${deg}°` },
    ]),
    ...down.flatMap(({ deg, px }) => [
      { key: `u${deg}`, x: x + TICK + LABEL_GAP, y: y - px, anchor: "start" as const, text: `${deg}°` },
      { key: `d${deg}`, x: x + TICK + LABEL_GAP, y: y + px, anchor: "start" as const, text: `${deg}°` },
    ]),
  ];

  return (
    <svg ref={svg} className="reticle" aria-hidden="true">
      {width > 0 && (
        <>
          <g className="reticle-halo">
            <path className="reticle-arm" d={lines} />
            <path className="reticle-fine" d={fine} />
          </g>
          <g className="reticle-lines">
            <path className="reticle-arm" d={lines} />
            <path className="reticle-fine" d={fine} />
          </g>
          <g className="reticle-labels">
            {labels.map((label) => (
              <text
                key={label.key}
                x={label.x}
                y={label.y}
                textAnchor={label.anchor}
                dominantBaseline={label.anchor === "start" ? "middle" : "auto"}
              >
                {label.text}
              </text>
            ))}
          </g>
        </>
      )}
    </svg>
  );
}
