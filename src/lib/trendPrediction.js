// Predikce dosažení limitu normy z trendu statické hodnoty (stejný princip jako u nevývahy)

// Vážený medián: hodnoty od nejstarší po nejnovější, novější mají větší váhu
function weightedMedian(values) {
  const items = values.map((v, i) => ({ v, w: i + 1 })).sort((a, b) => a.v - b.v);
  const half = items.reduce((s, x) => s + x.w, 0) / 2;
  let acc = 0;
  for (const x of items) { acc += x.w; if (acc >= half) return x.v; }
  return 0;
}

// points: [{ t, v }] seřazené podle času, limits: { bc, cd }, now: aktuální čas v čase senzoru (s)
export function predictTrend(points, limits, now) {
  if (points.length < 3) return { status: "insufficient" };
  const t0 = points[0].t;
  if ((points[points.length - 1].t - t0) / 86400 < 7) return { status: "insufficient" };

  const xs = points.map((p) => (p.t - t0) / 86400);
  const ys = points.map((p) => p.v);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const slope = den ? num / den : 0; // jednotka za den
  const intercept = my - slope * mx;
  const fit = intercept + slope * ((now - t0) / 86400);
  // Aktuální úroveň: vážený medián posledních 6 měření, pokud je vyšší než přímka
  const current = Math.max(fit, weightedMedian(ys.slice(-6)));

  const targets = [["B/C", limits?.bc], ["C/D", limits?.cd]].filter(([, v]) => v != null);
  const target = targets.find(([, v]) => current < v);
  const base = { slope, intercept, t0, current, points: n };
  if (!target) return { ...base, status: "exceeded", label: targets[targets.length - 1][0] };
  const days = slope > 0 ? (target[1] - current) / slope : Infinity;
  if (days > 1825) return { ...base, status: "stable", label: target[0] };
  return { ...base, status: "rising", label: target[0], limit: target[1], days_left: days };
}

const rank = (p) => (p.status === "exceeded" ? 1e9 : p.status === "rising" ? 1e6 - p.days_left : p.status === "stable" ? 1 : 0);

// rows: data z trendu (ts_unix + hodnoty), lines: křivky metriky. Vrací predikci nejhorší křivky.
export function worstPrediction(rows, lines, limits, idlePercent) {
  // Senzory ukládají místní čas jako UTC
  const now = Date.now() / 1000 - new Date().getTimezoneOffset() * 60;
  const valid = rows.filter((r) => r.ts_unix > 0 && r.ts_unix <= now + 3600);
  // Jen měření za chodu stroje
  const peak = (r) => Math.max(...lines.map((l) => r[l.key] ?? 0));
  const threshold = valid.reduce((m, r) => Math.max(m, peak(r)), 0) * (idlePercent / 100);
  const running = valid.filter((r) => peak(r) > threshold);
  return lines
    .map((l) => ({
      ...predictTrend(running.filter((r) => r[l.key] != null).map((r) => ({ t: r.ts_unix, v: r[l.key] })), limits, now),
      line: l,
    }))
    .sort((a, b) => rank(b) - rank(a))[0];
}