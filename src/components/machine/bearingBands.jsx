import React from "react";
import { ReferenceArea } from "recharts";

export const BEARING_COLORS = { BPFO: "#ef4444", BPFI: "#3b82f6", BSF: "#f59e0b", FTF: "#8b5cf6" };

// Pásma kolem defektní frekvence a jejích násobků (± pct %, nejméně ± 1 čára).
// Volá se jako funkce — recharts nevykreslí ReferenceArea zabalené ve vlastní komponentě.
export function renderBearingBands(freqLines, visibleFreqs, cfg, freqRes, maxF) {
  if (!freqLines || !cfg) return null;
  return Object.entries(freqLines)
    .filter(([name, hz]) => visibleFreqs[name] === true && hz > 0)
    .flatMap(([name, hz]) =>
      Array.from({ length: cfg.harmonics }, (_, i) => i + 1)
        .filter((k) => k * hz <= maxF)
        .map((k) => {
          const f = k * hz;
          const w = Math.max((f * cfg.pct) / 100, freqRes);
          return (
            <ReferenceArea
              key={`band-${name}-${k}`}
              x1={+(f - w).toFixed(2)}
              x2={+(f + w).toFixed(2)}
              ifOverflow="hidden"
              fill={BEARING_COLORS[name]}
              fillOpacity={0.15}
              stroke={BEARING_COLORS[name]}
              strokeOpacity={0.5}
              label={{ value: `${k}× ${name}`, position: "insideTop", fontSize: 9, fill: BEARING_COLORS[name], fontWeight: "bold" }}
            />
          );
        })
    );
}