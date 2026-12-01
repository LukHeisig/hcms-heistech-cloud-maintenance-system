import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { moduleData } from "@/lib/moduleData";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RefreshCw } from "lucide-react";

// Výběr měřicích míst (se zvoleným ložiskem), pro která se počítají ložiskové defekty, a přepočet historie
export default function BearingDefectPoints({ machineId }) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");

  const { data: points = [], isLoading, refetch } = useQuery({
    queryKey: ["bearingDefectPoints", machineId],
    queryFn: async () => {
      const list = (await moduleData.filter("VibrationSensorAssignment", { machine_id: machineId }, null, 200))
        .filter((a) => a.sensor_id && a.bearing_id)
        .sort((a, b) => a.schema_row_index - b.schema_row_index);
      const bearings = list.length ? await base44.entities.BearingType.filter({ id: { $in: list.map((a) => a.bearing_id) } }) : [];
      return list.map((a) => ({ ...a, bearing: bearings.find((b) => b.id === a.bearing_id) }));
    },
  });

  const toggle = async (p, checked) => {
    await moduleData.update("VibrationSensorAssignment", p.id, { bearing_defect_enabled: checked });
    refetch();
  };

  const recompute = async () => {
    setBusy(true);
    let total = 0;
    try {
      for (const p of points.filter((x) => x.bearing_defect_enabled)) {
        let cursor = null;
        let done = false;
        while (!done) {
          const { data } = await base44.functions.invoke("bearingDefects", { action: "recompute", machineId, sensorId: p.sensor_id, cursor });
          total += data.processed;
          cursor = data.cursor;
          done = data.done || data.processed === 0;
          setProgress(`Přepočteno ${total} měření…`);
        }
      }
      setProgress(`Hotovo, přepočteno ${total} měření.`);
    } catch (e) {
      setProgress(e.response?.data?.error || e.message);
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) return <p className="text-xs text-slate-500">Načítám měřicí místa…</p>;
  if (!points.length) return <p className="text-xs text-slate-500">Žádné měřicí místo nemá zvolené ložisko. Ložisko vyberte na vibrační kartě stroje.</p>;

  return (
    <div className="space-y-2">
      {points.map((p) => (
        <label key={p.id} className="flex items-center gap-2 text-sm text-slate-700">
          <Checkbox checked={!!p.bearing_defect_enabled} onCheckedChange={(v) => toggle(p, !!v)} />
          <span>Místo {p.schema_row_index + 1}</span>
          <span className="font-mono text-xs text-slate-500">{p.sensor_id}</span>
          <span className="text-xs text-slate-500">ložisko {p.bearing?.designation || "?"}</span>
        </label>
      ))}
      <div className="flex items-center gap-3 flex-wrap">
        <Button type="button" variant="outline" size="sm" disabled={busy || !points.some((p) => p.bearing_defect_enabled)} onClick={recompute}>
          <RefreshCw className={busy ? "animate-spin" : ""} />Přepočítat historii
        </Button>
        <span className="text-xs text-slate-500">{progress || "Přepočet použije uložené nastavení stroje, změny nejdříve uložte."}</span>
      </div>
    </div>
  );
}