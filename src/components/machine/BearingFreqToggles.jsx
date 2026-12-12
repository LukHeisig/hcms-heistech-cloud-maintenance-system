import React from "react";

// Přepínače defektních frekvencí jednoho ložiska (s popisem ložiska)
export default function BearingFreqToggles({ title, freqs, visible, onToggle, colors }) {
  return (
    <div className="bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-bold text-orange-700 whitespace-nowrap mr-1">⚙ {title}</span>
      {Object.entries(freqs).map(([name, hz]) => {
        const on = visible[name] === true;
        return (
          <button
            key={name}
            onClick={() => onToggle(name)}
            className={`flex items-center gap-1.5 text-[11px] font-semibold rounded px-2 py-0.5 border transition-all ${
              on ? "border-transparent text-white" : "border-slate-300 bg-white text-slate-500"
            }`}
            style={on ? { backgroundColor: colors[name] } : {}}
            title={`${on ? "Skrýt" : "Zobrazit"} ${name}`}
          >
            <span>{name}</span>
            <span className={`font-mono font-normal text-[10px] ${on ? "opacity-80" : ""}`}>{hz} Hz</span>
          </button>
        );
      })}
      <span className="text-[10px] text-slate-500">ve spektru čerchovaně, popisek vlevo od čáry</span>
    </div>
  );
}