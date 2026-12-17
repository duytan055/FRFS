// Chạy cả 4 service backend trong MỘT dịch vụ (dùng cho Render gói miễn phí).
// - api-gateway nghe ở cổng PORT do Render cấp (công khai).
// - auth / food / media nghe ở cổng nội bộ 127.0.0.1, chỉ gateway gọi tới.
// Một service bị sập => dừng tất cả để Render tự khởi động lại.
// Yêu cầu: đã chạy `pnpm run build:backend` trước.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_PORT = process.env.PORT || "3000";
const INTERNAL = {
  auth: "4001",
  food: "4002",
  media: "4003",
};
const local = (port) => `http://127.0.0.1:${port}`;

const services = [
  { name: "auth", dir: "apps/auth-service", port: INTERNAL.auth },
  {
    name: "food",
    dir: "apps/food-service",
    port: INTERNAL.food,
    env: { MEDIA_SERVICE_URL: local(INTERNAL.media) },
  },
  { name: "media", dir: "apps/media-service", port: INTERNAL.media },
  {
    name: "gateway",
    dir: "apps/api-gateway",
    port: PUBLIC_PORT,
    env: {
      AUTH_SERVICE_URL: local(INTERNAL.auth),
      FOOD_SERVICE_URL: local(INTERNAL.food),
      MEDIA_SERVICE_URL: local(INTERNAL.media),
    },
  },
];

// Giới hạn RAM mỗi tiến trình để cả 4 vừa gói 512MB
const MEMORY_MB = process.env.SERVICE_MAX_OLD_SPACE_MB || "110";
const children = [];
let shuttingDown = false;

const stopAll = (code) => {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const c of children) c.kill("SIGTERM");
  setTimeout(() => process.exit(code), 3000).unref();
};

for (const svc of services) {
  const child = spawn(
    process.execPath,
    [`--max-old-space-size=${MEMORY_MB}`, "dist/index.js"],
    {
      cwd: path.join(root, svc.dir),
      env: { ...process.env, ...svc.env, PORT: svc.port },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const tag = `[${svc.name}]`;
  child.stdout.on("data", (d) => process.stdout.write(`${tag} ${d}`));
  child.stderr.on("data", (d) => process.stderr.write(`${tag} ${d}`));
  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    console.error(`${tag} đã dừng (code ${code}, signal ${signal}). Dừng toàn bộ.`);
    stopAll(code || 1);
  });
  children.push(child);
}

process.on("SIGTERM", () => stopAll(0));
process.on("SIGINT", () => stopAll(0));
