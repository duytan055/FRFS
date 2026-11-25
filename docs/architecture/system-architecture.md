# 📘 Tài liệu Kỹ thuật Hệ thống FRFS (System Documentation)

## 1. Kiến trúc tổng thể (System Architecture)

Hệ thống FRFS được thiết kế theo mô hình **Microservices** nhằm tách biệt các nghiệp vụ cốt lõi, dễ bảo trì và tối ưu chi phí vận hành trên các nền tảng miễn phí (Free-tier):

```text
+-------------------------------------------------------------------+
|                     MOBILE APP (Expo / React Native)              |
|  - UI Screens (Auth, Map, Search, Food Detail, Profile, Settings) |
|  - MapService (Photon API + Nominatim OSM + Cache + Haversine)    |
+---------------------------------+---------------------------------+
                                  | HTTPS / REST API (JSON + JWT)
                                  v
+-------------------------------------------------------------------+
|                       API GATEWAY / REVERSE PROXY                 |
|  - Định tuyến request (/auth, /restaurants, /reviews)             |
|  - Xác thực JWT Token & Giới hạn tần suất (Rate Limiting)         |
+----------------+----------------+----------------+----------------+
                 |                |                |
                 v                v                v
+-----------------------+ +---------------+ +-----------------------+
|   Auth/User Service   | |  Restaurant   | |    Review Service     |
| - Đăng ký / Đăng nhập | |    Service    | | - Đánh giá & Sao      |
| - OTP / Bảo mật 2 lớp | | - Quán ăn     | | - Bình luận & Ảnh     |
| - Hồ sơ cá nhân       | | - Món ăn      | | - Lượt thích (Likes)  |
| - Onboarding (Mầm)    | | - Tìm quanh   | | - Thông báo           |
+-----------+-----------+ +-------+-------+ +-----------+-----------+
            |                     |                     |
            v                     v                     v
+-------------------------------------------------------------------+
|              POSTGRESQL + POSTGIS (Supabase / Neon)               |
|  - Schema riêng biệt: [auth_schema] | [restaurant_schema] | [review]
+-------------------------------------------------------------------+
                                  ^
                                  | Upload & CDN URL
                        +---------+---------+
                        |    Cloudinary /   |
                        |   Cloudflare R2   |
                        +-------------------+
```

Quy tắc giao tiếp giữa các Service
Độc lập dữ liệu (Database-per-Service): Mỗi service chỉ được phép truy vấn trực tiếp vào schema của chính mình.

Xác thực tập trung: Auth Service phát hành JWT Access Token (chứa userId, email, role). Các service còn lại (Restaurant, Review) dùng chung JWT_SECRET để tự giải mã và xác thực người dùng mà không cần gọi lại Auth Service ở mỗi request.

Lưu trữ đa phương tiện: Ảnh được upload lên Cloudinary / Cloudflare R2, Database chỉ lưu chuỗi URL (https://...).

4. Dịch vụ Bản đồ & Định vị (MapService)
   Để tối ưu chi phí (0 đồng), toàn bộ tác vụ bản đồ ở tầng Mobile sử dụng hệ sinh thái mã nguồn mở:

Định vị thiết bị: expo-location (lấy tọa độ GPS trực tiếp từ phần cứng, ưu tiên getLastKnownPositionAsync trước khi gọi getCurrentPositionAsync để tăng tốc độ tải bản đồ).

Tìm kiếm địa chỉ (Autocomplete): Gọi https://photon.komoot.io/api/ với tham số ưu tiên khu vực Quy Nhơn (lat=13.7829, lon=109.2196, lang=vi).

Dịch tọa độ ra địa chỉ (Reverse Geocoding): Gọi https://nominatim.openstreetmap.org/reverse kèm header bắt buộc User-Agent: FRFS-FoodReviewApp/1.0.

Tối ưu hiệu năng: Áp dụng bộ nhớ đệm trong RAM (Map cache TTL 5 phút) cho cả tìm kiếm và dịch tọa độ; tính khoảng cách giữa người dùng và quán ăn bằng công thức Haversine ngay tại client.
