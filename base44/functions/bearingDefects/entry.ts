import { createClientFromRequest } from 'npm:@base44/sdk@0.8.64';
import { canAccessSensor } from '../../shared/access.ts';
import { computeBearingDefects, BEAR_FIELDS } from '../../shared/bearingDefect.ts';

const FFT_FIELDS = ['id', 'sensor_id', 'sensor_data_id', 'timestamp_unix', 'frequency_resolution', 'true_resolution_hz',
  'oa_x', 'oa_y', 'oa_acc_z', 'vel_x_json', 'vel_y_json', 'vel_z_json', 'env_z_json'];

// Payload: { action: 'trend' | 'recompute', machineId, sensorId, cursor? }
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { action, machineId, sensorId, cursor } = await req.json().catch(() => ({}));
    if (!machineId || !sensorId) return Response.json({ error: 'Missing machineId or sensorId' }, { status: 400 });

    const db = base44.asServiceRole.entities;
    const machine = (await db.Machine.filter({ id: machineId }, null, 1))[0];
    if (!machine) return Response.json({ error: 'Machine not found' }, { status: 404 });
    const assignment = (await db.VibrationSensorAssignment.filter({ machine_id: machineId, sensor_id: sensorId }, null, 1))[0];
    if (!assignment || !(await canAccessSensor(base44, user, sensorId))) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Vadné záznamy s časem v budoucnosti se nepočítají
    const maxTs = Math.floor(Date.now() / 1000) + 3 * 3600; // časy jsou uložené jako místní čas (až +2 h)
    const from = machine.vibration_history_from ? Math.floor(new Date(machine.vibration_history_from).getTime() / 1000) : 0;

    if (action === 'trend') {
      const pts = await db.SensorTrendPoint.filter(
        { sensor_id: sensorId, timestamp_unix: { $gte: from, $lte: maxTs }, bear_rpm: { $gt: 0 } },
        '-timestamp_unix', 5000, 0, ['sensor_data_id', 'timestamp_unix', ...BEAR_FIELDS]);
      const points = pts.reverse().map((p) => {
        let harm = {};
        try { harm = JSON.parse(p.bear_harm_json || '{}'); } catch (_) { harm = {}; }
        return { t: p.timestamp_unix, sd: p.sensor_data_id, rpm: p.bear_rpm,
          bpfo: p.bear_bpfo_g ?? null, bpfi: p.bear_bpfi_g ?? null, bsf: p.bear_bsf_g ?? null, ftf: p.bear_ftf_g ?? null, harm };
      });
      return Response.json({ points });
    }

    if (action === 'recompute') {
      if (!['superAdmin', 'admin', 'manager'].includes(user.user_type)) {
        return Response.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (!machine.bearing_defect_enabled || !assignment.bearing_defect_enabled || !assignment.bearing_id) {
        return Response.json({ error: 'Sledování ložiskových defektů není pro toto místo zapnuté. Nejdříve uložte nastavení stroje.' }, { status: 400 });
      }
      const bearing = (await db.BearingType.filter({ id: assignment.bearing_id }, null, 1))[0];
      if (!bearing) return Response.json({ error: 'Ložisko nenalezeno' }, { status: 404 });

      const started = Date.now();
      let cur = Number(cursor) || from - 1;
      let processed = 0;
      let done = false;
      while (Date.now() - started < 40000) {
        const ffts = await db.SensorFFTData.filter(
          { sensor_id: sensorId, timestamp_unix: { $gt: cur, $lte: maxTs } }, 'timestamp_unix', 100, 0, FFT_FIELDS);
        if (!ffts.length) { done = true; break; }
        const sdIds = ffts.map((f) => f.sensor_data_id).filter(Boolean);
        const pts = await db.SensorTrendPoint.filter(
          { sensor_id: sensorId, sensor_data_id: { $in: sdIds } }, null, 500, 0, ['id', 'sensor_data_id']);
        const idBySd = new Map(pts.map((p) => [p.sensor_data_id, p.id]));
        const updates = [];
        const clear = [];
        for (const f of ffts) {
          const id = idBySd.get(f.sensor_data_id);
          if (!id) continue;
          const r = computeBearingDefects(f, bearing, machine);
          if (r) updates.push({ id, ...r }); else clear.push(id);
        }
        if (updates.length) await db.SensorTrendPoint.bulkUpdate(updates);
        if (clear.length) {
          await db.SensorTrendPoint.updateMany({ id: { $in: clear } }, { $unset: Object.fromEntries(BEAR_FIELDS.map((k) => [k, ''])) });
        }
        processed += ffts.length;
        cur = ffts[ffts.length - 1].timestamp_unix;
        if (ffts.length < 100) { done = true; break; }
      }
      return Response.json({ done, cursor: cur, processed });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}