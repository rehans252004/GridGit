import { BiDatum, CurrencySymbol, formatBiMetric } from './biAggregation';

export type AllBiChartKind =
  | 'pie'
  | 'barbell'
  | 'vertical-bar'
  | 'ranked-bar'
  | 'donut'
  | 'line'
  | 'area'
  | 'radar'
  | 'scatter'
  | 'treemap'
  | 'heatmap';

export function exportBiChartPng(
  kind: AllBiChartKind,
  chartTitle: string,
  insight: string,
  items: BiDatum[],
  ranked: BiDatum[],
  currency: CurrencySymbol,
  isPercent: boolean,
  isCount: boolean
) {
  const canvas = document.createElement('canvas');
  const width = 960;
  const height = 560;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fmt = (v: number, compact = false) =>
    formatBiMetric(v, currency, isPercent, isCount, compact);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(chartTitle, 36, 46);
  ctx.fillStyle = '#4F46E5';
  ctx.font = '14px sans-serif';
  ctx.fillText(insight, 36, 72);

  const maxAbs = Math.max(1, ...items.map((i) => i.absValue));
  const maxComp = Math.max(1, ...items.map((i) => Math.max(i.absValue, Math.abs(i.compareValue))));

  if (kind === 'vertical-bar') {
    const base = 460;
    const h = 320;
    const left = 64;
    const w = 850;
    const step = w / Math.max(1, items.length);
    const barW = Math.min(54, step * 0.55);

    items.forEach((item, i) => {
      const cx = left + i * step + step / 2;
      const bh = Math.max(4, (item.absValue / maxAbs) * h);
      ctx.fillStyle = item.color;
      ctx.fillRect(cx - barW / 2, base - bh, barW, bh);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fmt(item.value, true), cx, base - bh - 8);
      ctx.fillStyle = '#475569';
      ctx.font = '12px sans-serif';
      ctx.fillText(item.label.slice(0, 12), cx, base + 24);
    });
    ctx.textAlign = 'left';
  } else if (kind === 'pie' || kind === 'donut') {
    const cx = 290;
    const cy = 315;
    const r = 165;
    items.forEach((item) => {
      const s = ((item.startDeg - 90) * Math.PI) / 180;
      const e = ((item.endDeg - 90) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, s, e);
      ctx.closePath();
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    if (kind === 'donut') {
      ctx.beginPath();
      ctx.arc(cx, cy, 88, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }
    items.slice(0, 10).forEach((item, i) => {
      const ly = 165 + i * 32;
      ctx.fillStyle = item.color;
      ctx.fillRect(520, ly - 11, 14, 14);
      ctx.fillStyle = '#0F172A';
      ctx.font = '13px sans-serif';
      ctx.fillText(`${item.label.slice(0, 18)} — ${fmt(item.value, true)} (${item.sharePct.toFixed(1)}%)`, 544, ly);
    });
  } else if (kind === 'barbell') {
    const left = 220;
    const w = 640;
    const rowH = Math.min(54, Math.floor(380 / Math.max(1, items.length)));
    items.slice(0, 8).forEach((item, i) => {
      const y = 140 + i * rowH;
      ctx.fillStyle = '#0F172A';
      ctx.font = '13px sans-serif';
      ctx.fillText(item.label.slice(0, 20), 36, y + 5);

      const x1 = left + (Math.max(0, item.compareValue) / maxComp) * w;
      const x2 = left + (item.absValue / maxComp) * w;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x1, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#4F46E5';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x2, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = item.value >= item.compareValue ? '#059669' : '#F59E0B';
      ctx.fill();
    });
  } else if (kind === 'line' || kind === 'area') {
    const left = 64;
    const base = 460;
    const h = 320;
    const w = 840;
    const pts = items.map((item, i) => ({
      x: items.length === 1 ? left + w / 2 : left + (i / (items.length - 1)) * w,
      y:
        kind === 'area'
          ? base - (Math.abs(item.cumulativeValue) / Math.max(1, ...items.map((d) => Math.abs(d.cumulativeValue)))) * h
          : base - (item.absValue / maxAbs) * h,
      item,
    }));
    if (pts.length > 0) {
      if (kind === 'area') {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, base);
        pts.forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.lineTo(pts[pts.length - 1].x, base);
        ctx.closePath();
        ctx.fillStyle = 'rgba(79, 70, 229, 0.16)';
        ctx.fill();
      }
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = '#4F46E5';
      ctx.lineWidth = 3;
      ctx.stroke();
      pts.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#4F46E5';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      });
    }
  } else if (kind === 'radar') {
    const cx = 480;
    const cy = 315;
    const r = 170;
    const subset = items.slice(0, 8);
    if (subset.length >= 3) {
      ctx.beginPath();
      subset.forEach((item, i) => {
        const ang = (i / subset.length) * Math.PI * 2 - Math.PI / 2;
        const dist = (item.absValue / maxAbs) * r;
        const x = cx + Math.cos(ang) * dist;
        const y = cy + Math.sin(ang) * dist;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(79, 70, 229, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#4F46E5';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  } else if (kind === 'scatter') {
    const left = 80;
    const base = 460;
    const h = 320;
    const w = 800;
    items.forEach((item, i) => {
      const x = left + (Math.abs(item.compareValue) / maxComp) * w;
      const y = base - (item.absValue / maxAbs) * h;
      ctx.beginPath();
      ctx.arc(x, y, 8 + (item.absValue / maxAbs) * 14, 0, Math.PI * 2);
      ctx.fillStyle = item.color;
      ctx.globalAlpha = 0.8;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0F172A';
      ctx.font = '11px sans-serif';
      ctx.fillText(item.label.slice(0, 12), x + 12, y + 4 + (i % 2 === 0 ? -4 : 6));
    });
  } else if (kind === 'treemap') {
    let x = 36;
    const y = 110;
    const totalW = 888;
    const h = 400;
    const totalShare = Math.max(1, ranked.reduce((a, b) => a + b.sharePct, 0));
    ranked.forEach((item) => {
      const w = (item.sharePct / totalShare) * totalW;
      ctx.fillStyle = item.color;
      ctx.fillRect(x, y, Math.max(4, w - 3), h);
      if (w > 60) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(item.label.slice(0, 14), x + 10, y + 28);
        ctx.font = '12px monospace';
        ctx.fillText(`${item.sharePct.toFixed(1)}%`, x + 10, y + 48);
      }
      x += w;
    });
  } else {
    // ranked-bar or heatmap
    const rowH = Math.min(48, Math.floor(380 / Math.max(1, ranked.length)));
    ranked.slice(0, 9).forEach((item, i) => {
      const y = 125 + i * rowH;
      ctx.fillStyle = '#0F172A';
      ctx.font = '13px sans-serif';
      ctx.fillText(`#${i + 1} ${item.label.slice(0, 20)}`, 36, y + 18);
      const bw = Math.max(8, (item.absValue / maxAbs) * 520);
      ctx.fillStyle = item.color;
      ctx.fillRect(260, y + 5, bw, 18);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(fmt(item.value, true), 260 + bw + 12, y + 18);
    });
  }

  const link = document.createElement('a');
  link.download = `gridgit_${kind}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
