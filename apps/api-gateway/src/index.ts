import express, { Request, Response } from "express";
import cors from "cors";

const app = express();
app.use(cors());

const AUTH_SERVICE_URL =
  process.env.AUTH_SERVICE_URL || "http://localhost:3001";
const FOOD_SERVICE_URL =
  process.env.FOOD_SERVICE_URL || "http://localhost:3002";
const MEDIA_SERVICE_URL =
  process.env.MEDIA_SERVICE_URL || "http://localhost:3003";

async function proxyRequest(
  req: Request,
  res: Response,
  targetBaseUrl: string,
) {
  try {
    const queryIndex = req.originalUrl.indexOf("?");
    const search = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : "";
    const targetUrl = `${targetBaseUrl}${req.baseUrl}${req.path}${search}`;

    const headers: Record<string, string> = {};
    if (req.headers.authorization) {
      headers.authorization = req.headers.authorization;
    }

    const contentType = req.headers["content-type"];
    let body: BodyInit | undefined;

    if (req.method !== "GET" && req.method !== "HEAD") {
      if (contentType) {
        headers["content-type"] = contentType;
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      if (chunks.length > 0) {
        body = Buffer.concat(chunks);
      }
    }

    const upstreamRes = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
    });

    const responseBuffer = Buffer.from(await upstreamRes.arrayBuffer());
    const upstreamContentType = upstreamRes.headers.get("content-type");
    if (upstreamContentType) {
      res.setHeader("content-type", upstreamContentType);
    }
    res.status(upstreamRes.status).send(responseBuffer);
  } catch (error) {
    console.error("[ApiGateway] Proxy error:", error);
    res
      .status(502)
      .json({ success: false, message: "Không thể kết nối tới service" });
  }
}

app.get("/health", (_req, res) => {
  res.json({ success: true, service: "api-gateway" });
});

app.use("/api/v1/auth", (req, res) => proxyRequest(req, res, AUTH_SERVICE_URL));
app.use("/api/v1/users", (req, res) =>
  proxyRequest(req, res, AUTH_SERVICE_URL),
);
app.use("/api/v1/posts", (req, res) =>
  proxyRequest(req, res, FOOD_SERVICE_URL),
);
app.use("/api/v1/notifications", (req, res) =>
  proxyRequest(req, res, FOOD_SERVICE_URL),
);
app.use("/api/v1/media", (req, res) =>
  proxyRequest(req, res, MEDIA_SERVICE_URL),
);
// Trang quản trị: quản lý người dùng ở auth-service, còn lại (bài đăng, đánh giá, thống kê) ở food-service.
// Thứ tự quan trọng: /admin/users phải đứng trước /admin.
app.use("/api/v1/admin/users", (req, res) =>
  proxyRequest(req, res, AUTH_SERVICE_URL),
);
app.use("/api/v1/admin", (req, res) =>
  proxyRequest(req, res, FOOD_SERVICE_URL),
);

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`[ApiGateway] running on port ${PORT}`);
});
