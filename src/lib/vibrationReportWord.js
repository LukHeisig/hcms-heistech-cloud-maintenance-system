// Export zprávy z měření vibrací do Wordu (.doc, webový archiv s vloženými obrázky)
import { BAND_LABEL } from "@/lib/vibrationReport";
import { reportChartGroups } from "@/lib/reportCharts";

const LOGO = "https://media.base44.com/images/public/68f9f91f76faef5f76f2ef4a/38f0a76ec_logo.png";
const BAND_COLOR = { A: "#16a34a", B: "#16a34a", C: "#eab308", D: "#dc2626" };
const TREND = { up: "↑ roste", down: "↓ klesá", stable: "→ ustálený" };


const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const text = (s) => esc(s).replace(/\n/g, "<br>");
const num = (v) => (v == null ? "—" : v.toFixed(2).replace(".", ","));
const fmt = (d) => d.split("-").reverse().join(".");
const wrap = (b64) => b64.replace(/(.{76})/g, "$1\r\n");
const bandCell = (b) => b
  ? `<td align="center" style="background:${BAND_COLOR[b]};color:#fff;font-weight:bold">${b}</td>` : "<td>—</td>";

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

// Graf (SVG) -> PNG, Word neumí SVG zobrazit
async function svgToPng(svg) {
  const w = svg.width.baseVal.value, h = svg.height.baseVal.value;
  const clone = svg.cloneNode(true);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("font-family", "Arial, sans-serif");
  const img = await loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(clone)));
  const canvas = document.createElement("canvas");
  canvas.width = w * 2; canvas.height = h * 2;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { b64: canvas.toDataURL("image/png").split(",")[1], w, h };
}

async function loadLogo() {
  const blob = await (await fetch(LOGO)).blob();
  const dataUrl = await new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.readAsDataURL(blob); });
  const img = await loadImage(dataUrl);
  return { b64: dataUrl.split(",")[1], w: Math.round((img.naturalWidth / img.naturalHeight) * 40), h: 40 };
}

export async function exportReportToWord({ machine, meta, data, container }) {
  const svgs = [...container.querySelectorAll("svg.recharts-surface")].filter((s) => s.width.baseVal.value >= 100);
  const images = [await loadLogo().catch(() => null), ...(await Promise.all(svgs.map(svgToPng)))];
  const imgTag = (i) => images[i] ? `<img src="img${i}.png" width="${images[i].w}" height="${images[i].h}">` : "";

  const stds = [...new Map(data.points.filter((p) => p.standardName).map((p) => [p.standardName, p.limits])).entries()];
  const h = (t) => `<h3 style="font-size:11pt;border-bottom:1.5pt solid #1e293b;margin:14pt 0 6pt">${t}</h3>`;
  const info = (label, value) => `<td style="background:#f1f5f9;padding:4pt"><span style="color:#64748b;font-size:8pt">${label}</span><br><b>${esc(value)}</b></td>`;
  const fftPoints = data.points.filter((p) => p.fft);

  // Grafy jsou v náhledu ve stejném pořadí jako ve skupinách (rychlost, zrychlení, teplota)
  let imgIdx = 0;
  const chartRows = [];
  for (const group of reportChartGroups(data.points)) {
    const charts = group.map((c) => `<td width="50%" valign="top" style="padding-bottom:8pt">
    <p style="font-size:8pt;margin:0"><b>${esc(c.title)}</b></p>${imgTag(++imgIdx)}
    <p style="font-size:7pt;margin:0">${c.lines.map((l) => `<span style="color:${l.color}">■ ${esc(l.name)}</span>`).join(" &nbsp; ")}</p></td>`);
    for (let i = 0; i < charts.length; i += 2) chartRows.push(`<tr>${charts[i]}${charts[i + 1] || "<td></td>"}</tr>`);
  }

  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>@page Section1 { size: 595.3pt 841.9pt; margin: 34pt; } div.Section1 { page: Section1; }
body { font-family: Arial, sans-serif; font-size: 9pt; color: #0f172a; } table { border-collapse: collapse; width: 100%; } p { margin: 0 0 4pt; }
table.pts td, table.pts th { border-bottom: 0.5pt solid #cbd5e1; padding: 3pt; font-size: 8pt; text-align: left; } table.pts th { color: #64748b; }</style></head>
<body><div class="Section1">
<table><tr><td style="border-bottom:1.5pt solid #1e293b;padding-bottom:4pt">${imgTag(0)}</td>
<td align="right" style="border-bottom:1.5pt solid #1e293b;color:#64748b;font-size:8pt"><b>PROTOKOL Z MĚŘENÍ VIBRACÍ</b></td></tr></table>
<table style="margin-top:10pt"><tr><td><p style="font-size:15pt;margin:0"><b>Zpráva z měření vibrací – ${esc(machine?.name)}</b></p>
${machine?.inventory_number ? `<p style="font-size:8pt;color:#64748b">Inv. č. ${esc(machine.inventory_number)}</p>` : ""}</td>
${data.overall ? `<td width="110" align="center" style="background:${BAND_COLOR[data.overall]};color:#fff;font-weight:bold">${BAND_LABEL[data.overall]}</td>` : ""}</tr></table>
<p>&nbsp;</p>
<table><tr>${info("OBDOBÍ", `${fmt(meta.from)} – ${fmt(meta.to)}`)}${info("NORMA", stds.map(([n]) => n).join(", ") || "—")}${info("ZPRACOVAL", meta.author)}${info("VYHOTOVENO", fmt(meta.created))}</tr></table>
${h("01 CELKOVÉ HODNOTY [mm/s, g]")}
<table class="pts"><tr><th>Místo</th><th>Rychlost aktuální</th><th>Rychlost max</th><th>Průměr</th><th>Pásmo</th><th>Zrychlení max [g]</th><th>Obálka max [g]</th><th>Stav ložiska</th><th>Trend</th></tr>
${data.points.map((p) => `<tr><td><b>${esc(p.label)}</b></td><td>${num(p.velCur)}</td><td>${num(p.velMax)} ${p.axis ? `(${esc(p.axis)})` : ""}</td><td>${num(p.velAvg)}</td>${bandCell(p.velBand)}<td>${num(p.accMax)}</td><td>${num(p.envMax)}</td>${bandCell(p.bearingBand)}<td>${TREND[p.trend] || ""}</td></tr>`).join("")}</table>
${h("02 ZÁVĚR")}<p>${text(data.conclusion)}</p>
${h("03 DOPORUČENÍ")}<p>${text(data.recommendation)}</p>
${h("04 TRENDY")}<table>${chartRows.join("")}</table>
${fftPoints.length ? h("05 HODNOCENÍ FFT SPEKTER") + fftPoints.map((p) => `<p><b>${esc(p.label)}:</b> ${text(p.fft.summary)} ${p.fft.recommendations ? `<i>Doporučení: ${text(p.fft.recommendations)}</i>` : ""}</p>`).join("") : ""}
${h("ALARMY V OBDOBÍ")}
${data.alerts.length === 0 ? `<p style="color:#64748b;font-size:8pt">Bez alarmů.</p>` : data.alerts.slice(0, 30).map((a) => `<p style="font-size:8pt;margin:0">${new Date(a.date).toLocaleDateString("cs-CZ")} – ${esc(a.point)} – ${esc(a.label)}: ${esc(a.value?.toFixed?.(2))} ${esc(a.unit)} (${esc(a.severity)})</p>`).join("")}
${h("PŘÍLOHA – POUŽITÉ NORMY A PÁSMA")}
${stds.map(([name, l]) => `<p style="font-size:8pt">${esc(name)}: A/B ${l.ab ?? "–"} · B/C ${l.bc ?? "–"} · C/D ${l.cd ?? "–"} mm/s</p>`).join("")}
<p style="font-size:8pt;margin:0"><b>A</b> – stroj v bezvadném stavu.</p>
<p style="font-size:8pt;margin:0"><b>B</b> – vhodný pro dlouhodobý nepřetržitý provoz.</p>
<p style="font-size:8pt;margin:0"><b>C</b> – provoz po omezenou dobu, naplánujte nápravné opatření.</p>
<p style="font-size:8pt;margin:0"><b>D</b> – nebezpečné vibrace, nutný okamžitý zásah.</p>
<p>&nbsp;</p>
<table><tr><td style="border-top:0.5pt solid #cbd5e1;color:#64748b;font-size:8pt;padding-top:4pt">Heistech, s.r.o. · Dobrkovice 111, 763 07</td>
<td align="right" style="border-top:0.5pt solid #cbd5e1;color:#64748b;font-size:8pt;padding-top:4pt">www.heistech.cz</td></tr></table>
</div></body></html>`;

  const B = "----=_HCMS_REPORT";
  const base = "file:///C:/hcms/";
  const parts = [
    `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${B}"; type="text/html"\r\n`,
    `--${B}\r\nContent-Location: ${base}report.htm\r\nContent-Transfer-Encoding: base64\r\nContent-Type: text/html; charset="utf-8"\r\n\r\n${wrap(btoa(unescape(encodeURIComponent(html))))}\r\n`,
    ...images.map((im, i) => im ? `--${B}\r\nContent-Location: ${base}img${i}.png\r\nContent-Transfer-Encoding: base64\r\nContent-Type: image/png\r\n\r\n${wrap(im.b64)}\r\n` : ""),
    `--${B}--\r\n`,
  ];

  const url = URL.createObjectURL(new Blob([parts.join("\r\n")], { type: "application/msword" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `Zprava_vibrace_${(machine?.name || "stroj").replace(/[^\p{L}\p{N}]+/gu, "_")}_${meta.to}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}