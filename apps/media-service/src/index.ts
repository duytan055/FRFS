import "dotenv/config";
import express from "express";
import cors from "cors";
import mediaRoutes from "./routes/media.routes";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/v1/media", mediaRoutes);

const PORT = Number(process.env.PORT) || 3003;
app.listen(PORT, () => {
  console.log(`[MediaService] running on port ${PORT}`);
});
