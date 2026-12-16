import React from "react";
import { LineChart, Line, XAxis, YAxis, ReferenceLine, CartesianGrid, Legend } from "recharts";

// Trend jedné veličiny s hranicemi pásem (pevná velikost kvůli tisku)
export default function ReportTrendChart({ chart }) {
  const { ab, bc, cd } = chart.limits || {};
  return (
    <div>
      <p className="text-xs font-semibold mb-1">{chart.title}</p>
      <LineChart width={330} height={150} data={chart.point.chart} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" />
        <XAxis dataKey="d" tick={{ fontSize: 9 }} minTickGap={30} />
        <YAxis tick={{ fontSize: 9 }} />
        {ab != null && <ReferenceLine y={ab} stroke="#16a34a" strokeDasharray="4 3" />}
        {bc != null && <ReferenceLine y={bc} stroke="#eab308" strokeDasharray="4 3" />}
        {cd != null && <ReferenceLine y={cd} stroke="#dc2626" strokeDasharray="4 3" />}
        {chart.lines.map((l) => (
          <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={l.color} dot={false} strokeWidth={1.5} connectNulls isAnimationActive={false} />
        ))}
        <Legend wrapperStyle={{ fontSize: 9 }} iconSize={8} />
      </LineChart>
    </div>
  );
}