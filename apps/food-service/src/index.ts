import express from "express";
import cors from "cors";
import postsRoutes from "./routes/posts.routes";
import notificationsRoutes from "./routes/notifications.routes";
import adminRoutes from "./routes/admin.routes";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ success: true, service: "food-service" });
});

app.use("/api/v1/posts", postsRoutes);
app.use("/api/v1/notifications", notificationsRoutes);
app.use("/api/v1/admin", adminRoutes);

const PORT = Number(process.env.PORT) || 3002;
app.listen(PORT, () => {
  console.log(`[FoodService] running on port ${PORT}`);
});
