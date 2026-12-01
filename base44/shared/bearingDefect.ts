// Úzkopásmové sledování ložiskových defektů z obálky zrychlení (osa Z).
// Kolem 1×–N× násobku defektní frekvence (BPFO, BPFI, BSF, FTF) se vezme pásmo ± X %
// (nejméně ± 1 čára), v každém pásmu nejvyšší špička a z nich RSS = sumová hodnota [g].
// Čáry ležící přesně na násobcích otáčkové frekvence se do pásem nepočítají.

import { computeUnbalance } from './unbalance.ts';

const G = 9.80665; // spektrum obálky je uloženo v m/s²
export const DEFECT_TYPES = ['bpfo', 'bpfi', 'bsf', 'ftf'];
export const BEAR_FIELDS = ['bear_rpm', 'bear_bpfo_g', 'bear_bpfi_g', 'bear_bsf_g', 'bear_ftf_g', 'bear_harm_json'];

const arr = (s: any): number[] => {
  if (Array.isArray(s)) return s;
  if (!s) return [];
  try { return JSON.parse(s) || []; } catch (_) { return []; }
};

// Koeficienty z katalogu, jinak dopočet z geometrie ložiska
export function bearingCoefs(b: any) {
  if (b.bpfo_coef != null && b.bpfi_coef != null) {
    return { bpfo: b.bpfo_coef, bpfi: b.bpfi_coef, bsf: b.bsf_coef ?? 0, ftf: b.ftf_coef ?? 0 };
  }
  if (!b.nb || !b.bd || !b.pd) return { bpfo: 0, bpfi: 0, bsf: 0, ftf: 0 };
  const ratio = (b.bd / b.pd) * Math.cos(((b.contact_angle_deg || 0) * Math.PI) / 180);
  return {
    bpfo: 0.5 * b.nb * (1 - ratio),
    bpfi: 0.5 * b.nb * (1 + ratio),
    bsf: 0.5 * (b.pd / b.bd) * (1 - ratio * ratio),
    ftf: 0.5 * (1 - ratio),
  };
}

// Vrátí pole k uložení do trendového bodu, nebo null (stroj stojí / chybí spektrum)
export function computeBearingDefects(fft: any, bearing: any, machine: any) {
  const u = computeUnbalance(fft, 0, machine.motohours_threshold_mm_s ?? 0.3, { min: machine.rpm_min, max: machine.rpm_max });
  if (!u || !u.running || !(u.freq > 0)) return null;
  const env = arr(fft.env_z_json);
  if (!env.length) return null;

  const res = fft.frequency_resolution || 3.259;
  const pct = machine.bearing_defect_band_percent || 5;
  const count = Math.min(10, Math.max(1, Math.round(machine.bearing_defect_harmonics || 5)));
  const frBin = Math.round(u.freq / res);
  const coefs: any = bearingCoefs(bearing);
  const out: any = { bear_rpm: u.rpm };
  const harm: any = {};

  for (const t of DEFECT_TYPES) {
    const f0 = coefs[t] * u.freq;
    if (!(f0 > 0)) continue;
    const peaks: number[] = [];
    for (let k = 1; k <= count; k++) {
      const f = k * f0;
      const w = Math.max((f * pct) / 100, res);
      const lo = Math.max(1, Math.ceil((f - w) / res));
      const hi = Math.min(env.length - 1, Math.floor((f + w) / res));
      if (lo > env.length - 1) break;
      let peak = 0;
      for (let i = lo; i <= hi; i++) {
        if (frBin > 0 && i % frBin === 0) continue;
        if ((env[i] || 0) > peak) peak = env[i];
      }
      peaks.push(+(peak / G).toFixed(5));
    }
    harm[t] = peaks;
    out[`bear_${t}_g`] = +Math.sqrt(peaks.reduce((s, p) => s + p * p, 0)).toFixed(5);
  }
  out.bear_harm_json = JSON.stringify(harm);
  return out;
}

// Pro nové měření: zjistí, zda se má pro snímač počítat, a vrátí hodnoty (jinak null)
export async function bearingDefectsForSensor(db: any, sensorId: string, fft: any) {
  const a = (await db.VibrationSensorAssignment.filter({ sensor_id: sensorId, bearing_defect_enabled: true }, null, 1))[0];
  if (!a?.bearing_id) return null;
  const machine = (await db.Machine.filter({ id: a.machine_id }, null, 1))[0];
  if (!machine?.bearing_defect_enabled) return null;
  const bearing = (await db.BearingType.filter({ id: a.bearing_id }, null, 1))[0];
  return bearing ? computeBearingDefects(fft, bearing, machine) : null;
}