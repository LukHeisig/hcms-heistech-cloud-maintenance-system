// Určení chodu stroje v trendu: stejný zdroj a práh chodu jako u motohodin, nevývahy a ložiskových defektů
import { runLevel, runThreshold } from "@/lib/machineRunState";

// Popis triggeru chodu, např. "zrychlení Z nad 0,3 g"
export function runTriggerLabel(machine) {
  const byAcc = machine?.motohours_source === "acceleration";
  const value = String(runThreshold(machine)).replace(".", ",");
  return `${byAcc ? "zrychlení Z" : "rychlost vibrací"} nad ${value} ${byAcc ? "g" : "mm/s"}`;
}

// Vrací pole true/false (stroj běží) ke každému řádku trendu
export function runningFlags(rows, machine) {
  const threshold = runThreshold(machine);
  return rows.map((r) => runLevel(machine, r) > threshold);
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