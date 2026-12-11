// Určení chodu stroje v trendu: měření nad prahem (% maxima období) zvolené veličiny
const SOURCE_KEYS = {
  velocity: ["vel_rms_x_mm_s", "vel_rms_y_mm_s", "vel_rms_z_mm_s"],
  acceleration: ["oa_acc_z"],
};

export const IDLE_SOURCE_LABELS = { velocity: "rychlost vibrací", acceleration: "zrychlení Z" };

// Vrací pole true/false (stroj běží) ke každému řádku trendu
export function runningFlags(rows, source, percent) {
  const keys = SOURCE_KEYS[source] || SOURCE_KEYS.velocity;
  const peak = (r) => Math.max(0, ...keys.map((k) => r[k] ?? 0));
  const threshold = rows.reduce((m, r) => Math.max(m, peak(r)), 0) * (percent / 100);
  return rows.map((r) => peak(r) > threshold);
}

// Úseky grafu, kdy stroj stál: od prvního měření v klidu do prvního měření za chodu
export function stoppedIntervals(points) {
  const ranges = [];
  let start = null;
  points.forEach((p, i) => {
    if (p.__running === false) { if (start == null) start = i; }
    else if (start != null) { ranges.push([start, i]); start = null; }
  });
  const last = points.length - 1;
  if (start != null) ranges.push([start === last ? Math.max(0, start - 1) : start, last]);
  return ranges.map(([a, b]) => ({ x1: points[a].ts, x2: points[b].ts }));
}