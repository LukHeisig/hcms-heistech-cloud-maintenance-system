import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine, ReferenceArea } from "recharts";
import { BEARING_COLORS } from "@/components/machine/bearingBands";

const HARM_COLORS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b", "#a16207", "#0f172a"];
const RANGES = [
  { key: "today", label: "Dnes" },
  { key: "3d", label: "3 dny", days: 3 },
  { key: "7d", label: "Týden", days: 7 },
  { key: "30d", label: "Měsíc", days: 30 },
  { key: "365d", label: "Rok", days: 365 },
  { key: "all", label: "Vše" },
];
// Senzory ukládají místní čas jako UTC — neposouvat o časové pásmo
const fmt = (t, opts) => new Date(t * 1000).toLocaleString("cs-CZ", { timeZone: "UTC", ...opts });

// Trend sumové hodnoty ložiskových defektů (nebo jednotlivých násobků) přes celou šířku
export default function BearingDefectTrend({ machineId, sensorId, visibleFreqs, activeRecordId, onSelect, cfg }) {
  const [mode, setMode] = useState("sum"); // sum | harm
  const [avg, setAvg] = useState(1); // počet měření klouzavého průměru (1 = bez)
  const [range, setRange] = useState("3d");
  const [zoom, setZoom] = useState(null); // [od, do] výřez v rámci období
  const [drag, setDrag] = useState(null); // právě tažený výřez
  const types = Object.keys(BEARING_COLORS).filter((n) => visibleFreqs[n]);

  const { data: points = [], isLoading } = useQuery({
    queryKey: ["bearingDefectTrend", machineId, sensorId],
    queryFn: async () => (await base44.functions.invoke("bearingDefects", { action: "trend", machineId, sensorId })).data.points,
    staleTime: 60000,
  });

  const harmType = types[0];
  const harmCount = useMemo(
    () => (harmType ? Math.max(0, ...points.map((p) => p.harm?.[harmType.toLowerCase()]?.length || 0)) : 0),
    [points, harmType]);
  const data = useMemo(() => points.map((p) => {
    const row = { t: p.t, sd: p.sd, rpm: p.rpm, BPFO: p.bpfo, BPFI: p.bpfi, BSF: p.bsf, FTF: p.ftf };
    (p.harm?.[harmType?.toLowerCase()] || []).forEach((v, i) => { row[`h${i + 1}`] = v; });
    return row;
  }), [points, harmType]);
  // Klouzavý průměr z posledních N měření (vyhlazení trendu)
  const chartData = useMemo(() => {
    if (avg <= 1) return data;
    const keys = ["BPFO", "BPFI", "BSF", "FTF", ...Array.from({ length: harmCount }, (_, i) => `h${i + 1}`)];
    return data.map((row, idx) => {
      const out = { ...row };
      const win = data.slice(Math.max(0, idx - avg + 1), idx + 1);
      keys.forEach((k) => {
        const vals = win.map((r) => r[k]).filter((v) => v != null);
        out[k] = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null;
      });
      return out;
    });
  }, [data, avg, harmCount]);
  // Zobrazené období + zoom (výřez tažením myší)
  const visible = useMemo(() => {
    const nowLocal = Date.now() / 1000 - new Date().getTimezoneOffset() * 60;
    const days = RANGES.find((r) => r.key === range)?.days;
    const from = range === "today" ? Math.floor(nowLocal / 86400) * 86400 : days ? nowLocal - days * 86400 : 0;
    return chartData.filter((d) => d.t >= from && (!zoom || (d.t >= zoom[0] && d.t <= zoom[1])));
  }, [chartData, range, zoom]);
  const shortSpan = visible.length > 1 && visible[visible.length - 1].t - visible[0].t < 2 * 86400;
  const activeT = visible.find((d) => d.sd === activeRecordId)?.t;

  return (
    <Card>
      <CardHeader className="py-3 px-4 flex flex-row items-center justify-between gap-2 flex-wrap">
        <CardTitle className="text-xs font-semibold">
          Trend ložiskových defektů z obálky Z (g Peak){mode === "harm" && harmType ? `, násobky ${harmType}` : ""}
        </CardTitle>
        <div className="flex gap-1 items-center flex-wrap">
          {RANGES.map((r) => (
            <Button key={r.key} size="sm" variant={range === r.key ? "default" : "outline"} className="h-6 px-2 text-xs"
              onClick={() => { setRange(r.key); setZoom(null); }}>{r.label}</Button>
          ))}
          {zoom && <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => setZoom(null)}>Zrušit zoom</Button>}
          <Select value={String(avg)} onValueChange={(v) => setAvg(Number(v))}>
            <SelectTrigger className="h-6 w-44 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Bez průměrování</SelectItem>
              <SelectItem value="5">Průměr z 5 měření</SelectItem>
              <SelectItem value="10">Průměr z 10 měření</SelectItem>
              <SelectItem value="20">Průměr z 20 měření</SelectItem>
              <SelectItem value="50">Průměr z 50 měření</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant={mode === "sum" ? "default" : "outline"} className="h-6 px-2 text-xs" onClick={() => setMode("sum")}>Sumová hodnota</Button>
          <Button size="sm" variant={mode === "harm" ? "default" : "outline"} className="h-6 px-2 text-xs" onClick={() => setMode("harm")}>Poruchové frekvence</Button>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        {isLoading ? (
          <p className="text-sm text-slate-500">Načítám trend…</p>
        ) : !types.length ? (
          <p className="text-sm text-slate-500">Klikněte nahoře na ložiskovou frekvenci (např. BPFO). Ve spektru obálky se vyznačí pásma a zde se zobrazí trend.</p>
        ) : !data.length ? (
          <p className="text-sm text-slate-500">Zatím nejsou spočtené žádné hodnoty. Spusťte „Přepočítat historii“ v administraci stroje.</p>
        ) : !visible.length ? (
          <p className="text-sm text-slate-500">Ve zvoleném období nejsou žádné hodnoty. Zvolte delší období.</p>
        ) : (
          <div className="select-none">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={visible}
              onMouseDown={(e) => { if (e?.activeLabel != null) setDrag([e.activeLabel, e.activeLabel]); }}
              onMouseMove={(e) => { if (drag && e?.activeLabel != null) setDrag([drag[0], e.activeLabel]); }}
              onMouseUp={(e) => {
                if (drag && drag[0] !== drag[1]) setZoom([Math.min(...drag), Math.max(...drag)]);
                else { const sd = e?.activePayload?.[0]?.payload?.sd; if (sd) onSelect(sd); }
                setDrag(null);
              }}
              onMouseLeave={() => setDrag(null)}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} tick={{ fontSize: 10 }}
                tickFormatter={(t) => fmt(t, shortSpan ? { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "numeric" })} />
              <YAxis tick={{ fontSize: 10 }} width={50} />
              <Tooltip labelFormatter={(t) => fmt(t, { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                formatter={(v, n) => [v?.toFixed ? v.toFixed(4) : v, n]} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {mode === "sum"
                ? types.map((n) => <Line key={n} type="monotone" dataKey={n} name={`${n} suma`} stroke={BEARING_COLORS[n]} dot={false} isAnimationActive={false} connectNulls />)
                : Array.from({ length: harmCount }, (_, i) => (
                    <Line key={i} type="monotone" dataKey={`h${i + 1}`} name={`${i + 1}× ${harmType}`} stroke={HARM_COLORS[i]} dot={false} isAnimationActive={false} connectNulls />
                  ))}
              {activeT != null && <ReferenceLine x={activeT} stroke="#0f172a" strokeDasharray="4 2" />}
              {drag && drag[0] !== drag[1] && <ReferenceArea x1={drag[0]} x2={drag[1]} fill="#2563eb" fillOpacity={0.15} />}
            </LineChart>
          </ResponsiveContainer>
          </div>
        )}
        <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-700">Co je sumová (celková) hodnota</p>
          <p>
            Z otáček stroje a katalogových koeficientů ložiska se určí defektní frekvence (BPFO vnější kroužek, BPFI vnitřní kroužek, BSF valivý element, FTF klec).
            Kolem ní a jejích násobků 1× až {cfg.harmonics}× se ve spektru obálky zrychlení Z vezme pásmo ± {cfg.pct} % (nejméně ± 1 spektrální čára).
          </p>
          <p>
            V každém pásmu se použije nejvyšší špička a sumová hodnota je jejich RSS, tedy √(š₁² + š₂² + … + šₙ²), v g Peak.
            Čáry ležící přesně na násobcích otáčkové frekvence se nezapočítávají.
          </p>
          <p>
            Jedno číslo tak shrnuje energii daného defektu včetně jeho násobků. Důležitý je vývoj v čase: trvalý růst znamená rozvíjející se poškození, absolutní hodnotu porovnávejte jen v rámci stejného místa a stejných otáček.
            Volba „Poruchové frekvence“ ukáže špičky jednotlivých násobků zvlášť.
          </p>
        </div>
        <p className="text-[11px] text-slate-500 mt-1">Klikem na bod v trendu se otevře spektrum daného měření. Tažením myší přes graf přiblížíte vybraný úsek. Zobrazují se jen měření za chodu stroje.</p>
      </CardContent>
    </Card>
  );
}