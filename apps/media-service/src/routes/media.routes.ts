import { Router, Request, Response, NextFunction } from "express";
import multer from "multer";
import cloudinary from "../config/cloudinary";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const extension = file.originalname.split(".").pop()?.toLowerCase();
    const allowedFormats: Record<string, string[]> = {
      "image/jpeg": ["jpg", "jpeg"],
      "image/png": ["png"],
      "image/webp": ["webp"],
    };
    if (
      allowedFormats[file.mimetype]?.includes(extension || "")
    ) {
      cb(null, true);
      return;
    }
    cb(new Error("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP."));
  },
});

const handleImageUpload = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  upload.single("image")(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({
        success: false,
        message: "Ảnh không được lớn hơn 25 MB.",
      });
      return;
    }
    if (error instanceof Error && error.message.startsWith("Chỉ hỗ trợ ảnh")) {
      res.status(400).json({ success: false, message: error.message });
      return;
    }
    console.error("[MediaService] Image upload validation error:", error);
    res.status(400).json({
      success: false,
      message: "Không thể xử lý ảnh. Vui lòng chọn ảnh khác.",
    });
  });
};

router.post(
  "/upload",
  handleImageUpload,
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: "Thiếu file ảnh" });
        return;
      }

      const folder =
        typeof req.body?.folder === "string" && req.body.folder.trim()
          ? req.body.folder.trim()
          : "frfs/food-posts";

      const uploadResult = await new Promise<{
        secure_url: string;
        public_id: string;
      }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder,
            resource_type: "image",
            transformation: [
              { width: 1000, crop: "limit" },
              { quality: "auto:good", fetch_format: "auto" },
            ],
          },
          (error, result) => {
            if (error || !result) {
              reject(error || new Error("Upload Cloudinary thất bại"));
              return;
            }
            resolve({
              secure_url: result.secure_url,
              public_id: result.public_id,
            });
          },
        );
        stream.end(req.file!.buffer);
      });

      res.status(201).json({
        success: true,
        data: {
          imageUrl: uploadResult.secure_url,
          publicId: uploadResult.public_id,
        },
      });
    } catch (error: any) {
      console.error("[MediaService] Upload error:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Lỗi khi tải ảnh lên dịch vụ lưu trữ",
      });
    }
  },
);

function extractCloudinaryPublicId(input: {
  publicId?: unknown;
  imageUrl?: unknown;
}): string | null {
  if (typeof input.publicId === "string" && input.publicId.trim()) {
    return input.publicId.trim();
  }

  if (typeof input.imageUrl !== "string" || !input.imageUrl.trim()) {
    return null;
  }

  try {
    const url = new URL(input.imageUrl.trim());
    const uploadMarker = "/upload/";
    const idx = url.pathname.indexOf(uploadMarker);
    if (idx === -1) return null;

    let rest = url.pathname.slice(idx + uploadMarker.length);
    rest = rest.replace(/^v\d+\//, "");
    rest = rest.replace(/\.[^/.]+$/, "");

    return rest || null;
  } catch {
    return null;
  }
}

router.delete("/", async (req: Request, res: Response): Promise<void> => {
  try {
    const publicId = extractCloudinaryPublicId({
      publicId: req.body?.publicId,
      imageUrl: req.body?.imageUrl,
    });

    if (!publicId) {
      res.status(400).json({
        success: false,
        message: "Thiếu publicId hoặc imageUrl hợp lệ để xóa ảnh",
      });
      return;
    }

    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
    });

    if (result.result !== "ok" && result.result !== "not found") {
      res.status(500).json({
        success: false,
        message: `Không thể xóa ảnh trên Cloudinary (trạng thái: ${result.result})`,
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        publicId,
        status: result.result,
      },
    });
  } catch (error: any) {
    console.error("[MediaService] Delete error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Lỗi khi xóa ảnh trên dịch vụ lưu trữ",
    });
  }
});

export default router;
