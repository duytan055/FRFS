import { useEffect, useState } from "react";
import { api, ContentStats, UserStats } from "../api";
import { ErrorBox } from "../components";
import {
  ChartCard,
  DataTable,
  HBarChart,
  Legend,
  LineChart,
  SegmentedBar,
} from "../charts";

type Tab = "dashboard" | "moderation" | "posts" | "users";
type Range = 7 | 30 | 90;

interface ChartData {
  days: number;
  daily: { day: string; posts: number; reviews: number }[];
  categories: { category: string; count: number }[];
  topRated: { id: string; name: string; avgRating: number; ratingCount: number }[];
}

// Vai trò màu (giá trị nằm trong styles.css)
const C = {
  posts: "var(--series-1)",
  reviews: "var(--series-2)",
  users: "var(--series-3)",
  pending: "var(--status-warning)",
  approved: "var(--status-good)",
  rejected: "var(--status-critical)",
};

const statusSegments = (s?: Record<string, number>) => [
  { label: "Chờ duyệt", value: s?.PENDING ?? 0, color: C.pending, ink: "#0b0b0b" },
  { label: "Đã duyệt", value: s?.APPROVED ?? 0, color: C.approved, ink: "#ffffff" },
  { label: "Từ chối", value: s?.REJECTED ?? 0, color: C.rejected, ink: "#ffffff" },
];

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const fmtDay = (iso: string) => iso.split("-").reverse().slice(0, 2).join("/");

export default function Dashboard({ onGoTo }: { onGoTo: (tab: Tab) => void }) {
  const [range, setRange] = useState<Range>(30);
  const [content, setContent] = useState<ContentStats | null>(null);
  const [users, setUsers] = useState<UserStats | null>(null);
  const [charts, setCharts] = useState<ChartData | null>(null);
  const [userDaily, setUserDaily] = useState<{ day: string; users: number }[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api<ContentStats>("/admin/stats"), api<UserStats>("/admin/users/stats")])
      .then(([c, u]) => {
        setContent(c);
        setUsers(u);
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    setError("");
    Promise.all([
      api<ChartData>(`/admin/stats/charts?days=${range}`),
      api<{ daily: { day: string; users: number }[] }>(`/admin/users/stats/daily?days=${range}`),
    ])
      .then(([c, u]) => {
        setCharts(c);
        setUserDaily(u.daily);
      })
      .catch((err) => setError(err.message));
  }, [range]);

  const pendingTotal = (content?.posts.PENDING ?? 0) + (content?.reviews.PENDING ?? 0);
  const dates = charts?.daily.map((d) => d.day) ?? [];
  const usersByDay = new Map(userDaily.map((d) => [d.day, d.users]));
  const lineSeries = charts
    ? [
        { key: "posts", label: "Bài đăng", color: C.posts, values: charts.daily.map((d) => d.posts) },
        { key: "reviews", label: "Đánh giá", color: C.reviews, values: charts.daily.map((d) => d.reviews) },
        { key: "users", label: "Người dùng mới", color: C.users, values: dates.map((d) => usersByDay.get(d) ?? 0) },
      ]
    : [];

  return (
    <div className="dashboard">
      <div className="dash-head">
        <h2>Tổng quan</h2>
        <div className="segmented" role="group" aria-label="Khoảng thời gian">
          {([7, 30, 90] as Range[]).map((r) => (
            <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>
              {r} ngày
            </button>
          ))}
        </div>
      </div>
      <ErrorBox message={error} />

      {pendingTotal > 0 && (
        <div className="callout" onClick={() => onGoTo("moderation")}>
          ⚠️ <b>Cần duyệt:</b> {content?.posts.PENDING ?? 0} bài đăng, {content?.reviews.PENDING ?? 0} đánh giá có ảnh.
          Bấm để mở hàng chờ →
        </div>
      )}

      <div className="tile-grid">
        <Tile label="Chờ duyệt" value={pendingTotal} hero onClick={() => onGoTo("moderation")} />
        <Tile
          label="Bài đăng"
          value={content?.posts.total}
          sub={charts ? `+${sum(charts.daily.map((d) => d.posts))} trong ${range} ngày` : undefined}
          onClick={() => onGoTo("posts")}
        />
        <Tile
          label="Đánh giá"
          value={content?.reviews.total}
          sub={charts ? `+${sum(charts.daily.map((d) => d.reviews))} trong ${range} ngày` : undefined}
          onClick={() => onGoTo("posts")}
        />
        <Tile
          label="Người dùng"
          value={users?.total}
          sub={users ? `${users.locked} bị khoá` : undefined}
          onClick={() => onGoTo("users")}
        />
      </div>

      {charts && (
        <>
          <ChartCard
            title="Hoạt động theo ngày"
            subtitle={`Số bài đăng, đánh giá và người dùng mới mỗi ngày · ${range} ngày gần nhất`}
            table={
              <DataTable
                head={["Ngày", "Bài đăng", "Đánh giá", "Người dùng mới"]}
                rows={charts.daily.map((d) => [fmtDay(d.day), d.posts, d.reviews, usersByDay.get(d.day) ?? 0])}
              />
            }
          >
            <LineChart dates={dates} series={lineSeries} />
          </ChartCard>

          <div className="chart-grid">
            <ChartCard
              title="Trạng thái kiểm duyệt"
              subtitle="Toàn bộ nội dung từ trước tới nay"
              table={
                <DataTable
                  head={["Trạng thái", "Bài đăng", "Đánh giá"]}
                  rows={statusSegments(content?.posts).map((s, i) => [
                    s.label,
                    s.value,
                    statusSegments(content?.reviews)[i].value,
                  ])}
                />
              }
            >
              <SegmentedBar label="Bài đăng" segments={statusSegments(content?.posts)} />
              <SegmentedBar label="Đánh giá" segments={statusSegments(content?.reviews)} />
              <Legend items={statusSegments().map((s) => ({ label: s.label, color: s.color }))} />
            </ChartCard>

            <ChartCard
              title="Bài đăng theo danh mục"
              subtitle={`${range} ngày gần nhất`}
              table={
                <DataTable
                  head={["Danh mục", "Số bài"]}
                  rows={charts.categories.map((c) => [c.category, c.count])}
                />
              }
            >
              <HBarChart
                rows={charts.categories.map((c) => ({ label: c.category, value: c.count }))}
                color={C.posts}
                emptyText="Không có bài đăng nào trong khoảng này"
              />
            </ChartCard>

            <ChartCard
              title="Món được đánh giá cao nhất"
              subtitle="Điểm sao trung bình, chỉ tính đánh giá đã duyệt"
              table={
                <DataTable
                  head={["Món", "Điểm TB", "Lượt chấm"]}
                  rows={charts.topRated.map((t) => [t.name, t.avgRating.toFixed(1), t.ratingCount])}
                />
              }
            >
              <HBarChart
                rows={charts.topRated.map((t) => ({
                  label: t.name,
                  value: t.avgRating,
                  hint: `${t.ratingCount} lượt chấm`,
                }))}
                color={C.posts}
                max={5}
                format={(v) => `${v.toFixed(1)} ★`}
                emptyText="Chưa có món nào được chấm sao"
              />
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}

function Tile({
  label,
  value,
  sub,
  hero,
  onClick,
}: {
  label: string;
  value?: number;
  sub?: string;
  hero?: boolean;
  onClick: () => void;
}) {
  return (
    <button className={`card tile ${hero ? "tile-hero" : ""}`} onClick={onClick}>
      <span className="tile-label">{label}</span>
      <span className="tile-value">{value ?? "—"}</span>
      {sub && <span className="tile-sub">{sub}</span>}
    </button>
  );
}
