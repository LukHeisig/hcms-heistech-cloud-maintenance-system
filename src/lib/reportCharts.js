// Grafy trendů ve zprávě z měření vibrací (stejné pořadí pro náhled i export do Wordu)
const VEL = [["x", "#2563eb"], ["y", "#f97316"], ["z", "#16a34a"]];
const has = (p, k) => p.chart.some((e) => e[k] != null);

export function reportChartGroups(points) {
  return [
    points.filter((p) => p.chart.length).map((p) => ({
      point: p, title: `Trend rychlosti vibrací – ${p.label} [mm/s]`, limits: p.limits,
      lines: VEL.map(([k, c]) => ({ key: k, color: c, name: p.axisNames?.[k] || k.toUpperCase() })),
    })),
    points.filter((p) => has(p, "a")).map((p) => ({
      point: p, title: `Trend zrychlení – ${p.label} [g]`, limits: p.accLimits,
      lines: [{ key: "a", color: "#7c3aed", name: "Zrychlení Z" }],
    })),
    points.filter((p) => has(p, "t")).map((p) => ({
      point: p, title: `Trend teploty – ${p.label} [°C]`, limits: p.tempLimits,
      lines: [{ key: "t", color: "#0891b2", name: "Teplota" }],
    })),
  ].filter((g) => g.length);
}