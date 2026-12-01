import React from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import BearingDefectPoints from "@/components/admin/BearingDefectPoints";

export default function BearingDefectSettings({ formData, setFormData, machineId }) {
  const set = (k, v) => setFormData({ ...formData, [k]: v });
  return (
    <div className="space-y-3 border-t border-slate-200 pt-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label>Sledovat ložiskové defekty</Label>
          <p className="text-xs text-slate-500">Úzkopásmová sumová hodnota z obálky zrychlení kolem BPFO, BPFI, BSF a FTF a jejich násobků. Ukládá se do trendu, aby byl vidět růst defektu v čase.</p>
        </div>
        <Switch checked={!!formData.bearing_defect_enabled} onCheckedChange={(v) => set("bearing_defect_enabled", v)} />
      </div>
      {formData.bearing_defect_enabled && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label htmlFor="bearing_defect_band_percent">Šířka pásma (± %)</Label>
              <Input id="bearing_defect_band_percent" type="number" min={1} max={20} step="0.5" value={formData.bearing_defect_band_percent ?? 5} onChange={(e) => set("bearing_defect_band_percent", e.target.value)} />
            </div>
            <div>
              <Label htmlFor="bearing_defect_harmonics">Počet násobků</Label>
              <Input id="bearing_defect_harmonics" type="number" min={1} max={10} step="1" value={formData.bearing_defect_harmonics ?? 5} onChange={(e) => set("bearing_defect_harmonics", e.target.value)} />
            </div>
            <p className="text-xs text-slate-500 self-end">V každém pásmu se bere nejvyšší špička, sumová hodnota je RSS špiček. Počítá se jen za chodu stroje. Po změně pásma, násobků nebo ložiska přepočtěte historii.</p>
          </div>
          {machineId
            ? <BearingDefectPoints machineId={machineId} />
            : <p className="text-xs text-slate-500">Měřicí místa lze vybrat po uložení stroje.</p>}
        </>
      )}
    </div>
  );
}