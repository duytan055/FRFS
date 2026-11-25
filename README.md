# FRFS — Food Review

**FRFS** là nền tảng khám phá, định vị quán ngon và đánh giá ẩm thực địa phương (tập trung tại Quy Nhơn), được xây dựng theo kiến trúc **Microservices** kết hợp ứng dụng di động đa nền tảng **React Native (Expo)**.

---

## Tính năng chính

- **Khám phá & Tìm kiếm thông minh:** Tìm kiếm món ăn, quán ăn theo từ khóa, lịch sử tìm kiếm, danh mục phổ biến (*Hải sản, Món nước, Ăn vặt, Đặc sản, Đồ uống*) và danh sách món nổi bật.
- **Bản đồ ẩm thực & Định vị GPS:** Hiển thị quán ngon quanh vị trí hiện tại, tính khoảng cách chính xác (Haversine / PostGIS), tìm kiếm địa chỉ và dịch tọa độ miễn phí qua OpenStreetMap (Photon & Nominatim).
- **Trợ lý ảo Mầm (Onboarding & Gợi ý):** Cá nhân hóa trải nghiệm người dùng mới qua các bước chọn khẩu vị và khu vực.
- **Đánh giá & Tương tác cộng đồng:** Xem chi tiết món ăn, đọc/viết đánh giá kèm hình ảnh, thả tim và quản lý bài đăng cá nhân.
- **Quản lý Tài khoản & Bảo mật:** Đăng nhập/Đăng ký, cập nhật hồ sơ, đổi mật khẩu, xác thực 2 lớp (OTP), tùy chỉnh thông báo.

---

## Kiến trúc hệ thống & Công nghệ

Dự án được tổ chức theo hướng tách biệt từng dịch vụ độc lập (Microservices) và tối ưu chi phí vận hành (Free-tier ready):

| Thành phần | Công nghệ / Dịch vụ | Vai trò |
| :--- | :--- | :--- |
| **Mobile App** | React Native, Expo Router, TypeScript | Giao diện người dùng iOS & Android |
| **Bản đồ & Vị trí** | `expo-location`, `react-native-maps`, Photon API, Nominatim | Định vị GPS, tìm kiếm & dịch địa chỉ |
| **Backend Services** | REST API (Node.js / TypeScript), Docker | Xử lý nghiệp vụ theo từng Microservice |
| **Database** | PostgreSQL + PostGIS (Supabase / Neon) | Lưu trữ dữ liệu quan hệ & truy vấn không gian địa lý |
| **Lưu trữ hình ảnh** | Cloudinary / Cloudflare R2 | Lưu trữ và tối ưu hóa ảnh món ăn, avatar, review |

---

## Cấu trúc thư mục dự án

```text
FRFS/
├── mobile/                  # Ứng dụng di động React Native (Expo)
│   ├── app/                 # Routing theo màn hình (Expo Router)
│   │   ├── (auth)/          # Đăng nhập, Đăng ký, Onboarding
│   │   ├── (tabs)/          # Trang chủ, Bản đồ, Đăng bài, Thông báo, Hồ sơ
│   │   ├── settings/        # Cài đặt (Tài khoản, Bảo mật, Thông báo, Thông tin)
│   │   ├── search.tsx       # Tìm kiếm, Danh mục & Món nổi bật
│   │   └── food-detail.tsx  # Chi tiết món ăn & Đánh giá
│   ├── src/
│   │   ├── constants/       # Dữ liệu mẫu, cấu hình biến môi trường (env.ts)
│   │   ├── services/        # MapService (Photon, Nominatim, Haversine)
│   │   └── ...
│   └── app.json             # Cấu hình Expo & quyền truy cập vị trí
├── restaurant-service/      # Microservice quản lý Quán ăn, Món ăn & Danh mục
├── review-service/          # Microservice quản lý Đánh giá, Bình luận & Lượt thích
├── .gitignore               # Bỏ qua node_modules, build files và .env
└── README.md                # Tài liệu hướng dẫn dự án
