# Deploy FRFS miễn phí (Render + UptimeRobot)

Kiến trúc khi deploy:

| Thành phần | Chạy ở đâu | Ghi chú |
|---|---|---|
| Backend (gateway + auth + food + media) | Render, **1** web service free (`frfs-backend`) | `scripts/start-backend.mjs` chạy cả 4 service; chỉ gateway công khai |
| Web admin | Render static site (`frfs-admin`) | Trang tĩnh, không ngủ, không tính giờ |
| Database | Neon (đã có) | |
| Redis | Upstash (đã có) | |
| Ảnh | Cloudinary (đã có) | |
| Giữ backend luôn thức | UptimeRobot, ping `/health` mỗi 5 phút | Render free ngủ sau 15 phút không có request |

Render free cho 750 giờ/tháng **mỗi tài khoản**: 1 web service chạy 24/7 ≈ 744 giờ, vừa đủ.
Đừng tạo thêm web service free khác trên cùng tài khoản.

## 1. Đổi mật khẩu admin

Trong `apps/auth-service`:

```powershell
npx tsx --env-file=.env scripts/create-admin.ts adminFRFS001@gmail.com "<mật-khẩu-mạnh>"
```

## 2. Đưa code lên GitHub

Render lấy code từ GitHub, nên mọi thay đổi phải được commit và push
(ví dụ nhánh `feature/auth-otp-oauth`). Các file `.env` đã được `.gitignore` bỏ qua.

## 3. Tạo tài khoản Render

1. Vào https://render.com → **Get Started** → đăng nhập bằng **GitHub**.
2. Cho phép Render truy cập repo `FRFS`. Nếu repo thuộc tài khoản GitHub của người khác,
   chủ repo phải cấp quyền (hoặc tự làm bước này).

## 4. Tạo dịch vụ bằng Blueprint

1. Render Dashboard → **New +** → **Blueprint**.
2. Chọn repo `FRFS` và nhánh đã push. Render đọc `render.yaml` và hiện 2 dịch vụ:
   `frfs-backend`, `frfs-admin`.
3. Điền biến môi trường. Lấy giá trị từ `apps/auth-service/.env`, chép đúng nguyên giá trị:

   | Biến | Lấy từ |
   |---|---|
   | `DATABASE_URL` | `apps/auth-service/.env` |
   | `JWT_SECRET` | `apps/auth-service/.env` |
   | `REDIS_URL` | `apps/auth-service/.env` |
   | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | `apps/auth-service/.env` |
   | `MAIL_PROVIDER`, `MAIL_FROM`, `BREVO_API_KEY` | `apps/auth-service/.env` |
   | `GOOGLE_CLIENT_ID` | `apps/auth-service/.env` |
   | `VITE_API_URL` (của `frfs-admin`) | `https://frfs-backend.onrender.com/api/v1` (sửa lại ở bước 5 nếu URL khác) |

4. Bấm **Apply**. Build lần đầu mất khoảng 5–10 phút.

## 5. Kiểm tra backend

Mở `https://<tên-backend>.onrender.com/health` → phải thấy `{"success":true,"service":"api-gateway"}`.

Nếu URL backend thực tế khác `frfs-backend.onrender.com` (Render tự thêm hậu tố khi tên đã có người dùng):
`frfs-admin` → **Environment** → sửa `VITE_API_URL` → **Save** → **Manual Deploy** → **Deploy latest commit**
(Vite gắn URL vào lúc build nên phải build lại).

## 6. Đăng nhập web admin

Mở URL của `frfs-admin` (dạng `https://frfs-admin.onrender.com`) và đăng nhập bằng tài khoản admin.

## 7. Giữ backend luôn thức (UptimeRobot)

1. https://uptimerobot.com → đăng ký miễn phí.
2. **Add New Monitor** → loại **HTTP(s)** → URL `https://<tên-backend>.onrender.com/health` → chu kỳ **5 minutes** → **Create**.

## 8. Build APK cho người test

1. Thêm vào `apps/mobile/.env`:

   ```
   EXPO_PUBLIC_API_URL=https://<tên-backend>.onrender.com/api/v1
   ```

2. Build:

   ```powershell
   cd apps/mobile/android
   .\gradlew assembleRelease
   ```

3. File APK: `apps/mobile/android/app/build/outputs/apk/release/app-release.apk` → gửi cho người test
   (máy họ cần cho phép "Cài ứng dụng không rõ nguồn gốc").

Đăng nhập Google vẫn chạy vì bản release đang ký bằng debug keystore (SHA-1 đã đăng ký trên Google Cloud).

> Khi muốn quay lại chạy app với backend trên máy: xoá hoặc comment dòng `EXPO_PUBLIC_API_URL`
> rồi khởi động lại Metro (`npx expo start --clear --dev-client`).

## Sự cố thường gặp

- **Request đầu tiên chậm ~30–50 giây:** backend vừa thức dậy; kiểm tra UptimeRobot đang chạy.
- **Build lỗi trên Render:** xem tab **Logs** của `frfs-backend`.
- **Web admin báo "Không kết nối được tới máy chủ":** sai `VITE_API_URL`, hoặc chưa build lại sau khi sửa.
