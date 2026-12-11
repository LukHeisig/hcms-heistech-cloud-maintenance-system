import React from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function IdleSourceSelect({ formData, setFormData }) {
  return (
    <div>
      <Label>Chod stroje v trendu určovat podle</Label>
      <Select value={formData.idle_source || "velocity"} onValueChange={(v) => setFormData({ ...formData, idle_source: v })}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="velocity">Rychlost vibrací (nejvyšší z os X, Y, Z)</SelectItem>
          <SelectItem value="acceleration">Zrychlení (osa Z)</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-xs text-slate-500 mt-1">
        Zrychlení je vhodné u strojů na společném rámu, kam se rychlost vibrací přenáší ze sousedního stroje.
      </p>
    </div>
  );
}