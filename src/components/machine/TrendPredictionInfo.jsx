import React from "react";

const num = (v) => Number(v).toLocaleString("cs-CZ", { maximumSignificantDigits: 2 });

// Řádek s výsledkem predikce pod grafem trendu
export default function TrendPredictionInfo({ prediction: p, unit, loading }) {
  const box = "mt-3 rounded-lg p-3 text-sm";
  if (loading) return <div className={`${box} bg-slate-50 text-slate-600`}>Počítám predikci…</div>;
  if (!p) return null;
  if (p.status === "insufficient")
    return <div className={`${box} bg-slate-50 text-slate-600`}>Málo dat pro predikci. Je potřeba alespoň 7 dní měření za chodu stroje.</div>;
  const name = p.line.name;
  if (p.status === "exceeded")
    return <div className={`${box} bg-red-50 text-red-700 font-medium`}>{name}: limit {p.label} je již překročen (aktuálně {num(p.current)} {unit}).</div>;
  if (p.status === "stable")
    return <div className={`${box} bg-green-50 text-green-700`}>{name}: hodnota neroste (trend {num(p.slope)} {unit} za den), dosažení limitu {p.label} nelze odhadnout.</div>;
  const days = Math.round(p.days_left);
  const eta = new Date(Date.now() + p.days_left * 86400000).toLocaleDateString("cs-CZ");
  const cls = days <= 14 ? "bg-red-50 text-red-700" : days <= 60 ? "bg-yellow-50 text-yellow-800" : "bg-blue-50 text-blue-700";
  return (
    <div className={`${box} ${cls}`}>
      {name}: limit {p.label} bude podle trendu dosažen <b>{eta}</b> (za {days} dní). Nárůst {num(p.slope)} {unit} za den, aktuálně {num(p.current)} {unit} · {p.points} měření za chodu.
    </div>
  );
}