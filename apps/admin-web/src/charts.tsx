import { ReactNode, useEffect, useRef, useState } from "react";

// Biểu đồ SVG tự vẽ (không dùng thư viện). Màu theo vai trò, khai báo trong styles.css (.viz-root).

const useWidth = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, Math.floor(entry.contentRect.width))),
    );
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
};

const niceScale = (max: number) => {
  const m = Math.max(4, max);
  const rough = m / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((k) => k * pow).find((s) => s >= rough)!;
  const top = Math.ceil(m / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top; v += step) ticks.push(v);
  return { top, ticks };
};

const fmtDay = (iso: string) => {
  const [, mm, dd] = iso.split("-");
  return `${dd}/${mm}`;
};

// ---------- Khung thẻ biểu đồ: tiêu đề + nút xem bảng ----------
export function ChartCard({
  title,
  subtitle,
  table,
  children,
}: {
  title: string;
  subtitle?: string;
  table: ReactNode;
  children: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className="card chart-card viz-root">
      <header className="chart-head">
        <div>
          <h3 className="chart-title">{title}</h3>
          {subtitle && <div className="chart-sub">{subtitle}</div>}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setShowTable((v) => !v)}>
          {showTable ? "Xem biểu đồ" : "Xem bảng"}
        </button>
      </header>
      {showTable ? <div className="chart-table">{table}</div> : children}
    </section>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="legend">
      {items.map((it) => (
        <span key={it.label} className="legend-item">
          <span className="legend-key" style={{ background: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}

// ---------- Biểu đồ đường theo ngày ----------
export interface LineSeries {
  key: string;
  label: string;
  color: string;
  values: number[];
}

export function LineChart({
  dates,
  series,
  height = 260,
}: {
  dates: string[];
  series: LineSeries[];
  height?: number;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const m = { top: 12, right: 16, bottom: 28, left: 36 };
  const iw = width - m.left - m.right;
  const ih = height - m.top - m.bottom;
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const { top, ticks } = niceScale(max);
  const n = dates.length;
  const x = (i: number) => m.left + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const y = (v: number) => m.top + ih - (v / top) * ih;

  // Nhãn trục X thưa: khoảng 6 nhãn
  const every = Math.max(1, Math.ceil(n / 6));
  const tickIdx: number[] = [];
  for (let i = 0; i < n; i += every) tickIdx.push(i);
  if (n > 0 && tickIdx[tickIdx.length - 1] !== n - 1) {
    // Luôn có ngày cuối; nếu quá sát nhãn trước thì thay nhãn trước
    if (n - 1 - tickIdx[tickIdx.length - 1] < every / 2) tickIdx.pop();
    tickIdx.push(n - 1);
  }
  const xTicks = tickIdx.map((i) => ({ d: dates[i], i }));

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = Math.round((px / box.width) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  const tooltipLeft = hover !== null ? Math.min(x(hover) + 12, width - 170) : 0;

  return (
    <div>
      <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />
      <div ref={ref} className="chart-box">
        <svg width={width} height={height} role="img" aria-label="Hoạt động theo ngày">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={m.left}
                x2={width - m.right}
                y1={y(t)}
                y2={y(t)}
                className={t === 0 ? "axis-line" : "grid-line"}
              />
              <text x={m.left - 8} y={y(t)} className="tick" textAnchor="end" dominantBaseline="middle">
                {t}
              </text>
            </g>
          ))}
          {xTicks.map(({ d, i }) => (
            <text key={d} x={x(i)} y={height - 8} className="tick" textAnchor="middle">
              {fmtDay(d)}
            </text>
          ))}

          {series.map((s) => (
            <polyline
              key={s.key}
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke={s.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={m.top + ih} className="crosshair" />
              {series.map((s) => (
                <circle
                  key={s.key}
                  cx={x(hover)}
                  cy={y(s.values[hover])}
                  r={4.5}
                  fill={s.color}
                  stroke="var(--surface-1)"
                  strokeWidth={2}
                />
              ))}
            </g>
          )}

          <rect
            x={m.left}
            y={m.top}
            width={Math.max(0, iw)}
            height={Math.max(0, ih)}
            fill="transparent"
            onMouseMove={onMove}
            onMouseLeave={() => setHover(null)}
          />
        </svg>

        {hover !== null && (
          <div className="tooltip" style={{ left: tooltipLeft, top: m.top }}>
            <div className="tooltip-title">{fmtDay(dates[hover])}</div>
            {series.map((s) => (
              <div key={s.key} className="tooltip-row">
                <span className="legend-key" style={{ background: s.color }} />
                <span>{s.label}</span>
                <b>{s.values[hover]}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Thanh phân đoạn (một tổng chia phần) ----------
export interface Segment {
  label: string;
  value: number;
  color: string;
  ink: string; // màu chữ bên trong phần màu
}

export function SegmentedBar({ label, segments }: { label: string; segments: Segment[] }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const total = segments.reduce((a, s) => a + s.value, 0);
  const gap = 2;
  const visible = segments.filter((s) => s.value > 0);
  const usable = width - gap * Math.max(0, visible.length - 1);

  let cursor = 0;
  const parts = segments.map((s) => {
    if (s.value <= 0 || total === 0) return null;
    const w = (s.value / total) * usable;
    const part = { ...s, x: cursor, w, share: Math.round((s.value / total) * 100) };
    cursor += w + gap;
    return part;
  });

  return (
    <div className="seg-wrap">
      <div className="seg-label">
        <span>{label}</span>
        <span className="muted">{total} mục</span>
      </div>
      <div ref={ref} className="chart-box">
        {total === 0 ? (
          <div className="seg-empty">Chưa có dữ liệu</div>
        ) : (
          <svg width={width} height={28} role="img" aria-label={`${label}: ${segments.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
            {parts.map((p, i) =>
              p ? (
                <g
                  key={p.label}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                >
                  <rect x={p.x} y={0} width={p.w} height={28} rx={4} fill={p.color} />
                  {p.w >= 44 && (
                    <text x={p.x + 8} y={14} dominantBaseline="middle" className="seg-text" fill={p.ink}>
                      {p.value}
                    </text>
                  )}
                </g>
              ) : null,
            )}
          </svg>
        )}
        {hover !== null && parts[hover] && (
          <div
            className="tooltip"
            style={{ left: Math.min(parts[hover]!.x, width - 170), top: 34 }}
          >
            <div className="tooltip-row">
              <span className="legend-key" style={{ background: parts[hover]!.color }} />
              <span>{parts[hover]!.label}</span>
              <b>
                {parts[hover]!.value} · {parts[hover]!.share}%
              </b>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Biểu đồ thanh ngang ----------
export function HBarChart({
  rows,
  color,
  max,
  format = (v) => String(v),
  emptyText = "Chưa có dữ liệu",
}: {
  rows: { label: string; value: number; hint?: string }[];
  color: string;
  max?: number;
  format?: (v: number) => string;
  emptyText?: string;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  if (rows.length === 0) return <div className="seg-empty">{emptyText}</div>;

  const labelW = Math.min(150, Math.floor(width * 0.38));
  const valueW = 44;
  const trackW = Math.max(40, width - labelW - valueW - 8);
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  const rowH = 34;
  const barH = 16;
  const height = rows.length * rowH;

  // Thanh bo tròn 4px ở đầu giá trị, vuông ở đường gốc
  const barPath = (x0: number, yTop: number, w: number) => {
    const r = Math.min(4, w);
    return `M${x0},${yTop} h${w - r} a${r},${r} 0 0 1 ${r},${r} v${barH - 2 * r} a${r},${r} 0 0 1 ${-r},${r} h${-(w - r)} Z`;
  };

  return (
    <div ref={ref} className="chart-box">
      <svg width={width} height={height} role="img" aria-label={rows.map((r) => `${r.label} ${format(r.value)}`).join(", ")}>
        <line x1={labelW} x2={labelW} y1={0} y2={height} className="axis-line" />
        {rows.map((r, i) => {
          const w = Math.max(r.value > 0 ? 2 : 0, (r.value / top) * trackW);
          const yTop = i * rowH + (rowH - barH) / 2;
          return (
            <g
              key={r.label + i}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <rect x={0} y={i * rowH} width={width} height={rowH} fill="transparent" />
              <text x={labelW - 10} y={yTop + barH / 2} className="bar-label" textAnchor="end" dominantBaseline="middle">
                {r.label.length > 20 ? r.label.slice(0, 19) + "…" : r.label}
              </text>
              {w > 0 && <path d={barPath(labelW, yTop, w)} fill={color} opacity={hover === null || hover === i ? 1 : 0.55} />}
              <text x={labelW + w + 6} y={yTop + barH / 2} className="bar-value" dominantBaseline="middle">
                {format(r.value)}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: labelW, top: hover * rowH + rowH }}>
          <div className="tooltip-title">{rows[hover].label}</div>
          <div className="tooltip-row">
            <b>{format(rows[hover].value)}</b>
            {rows[hover].hint && <span className="muted">{rows[hover].hint}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Bảng dữ liệu (chế độ xem bảng) ----------
export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="table data-table">
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={h} className={i > 0 ? "num" : ""}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j} className={j > 0 ? "num" : ""}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
