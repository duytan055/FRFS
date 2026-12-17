import path from "path";
import dotenv from "dotenv";
dotenv.config({ path: path.resolve(__dirname, "../.env") });

import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import adminRoutes from "./routes/admin.routes";

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const HOST = "0.0.0.0";

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "OK", service: "auth-service" });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/admin/users", adminRoutes);

app.listen(PORT, HOST, () => {
  console.log(`🚀 auth-service đang chạy tại http://${HOST}:${PORT}`);
});
