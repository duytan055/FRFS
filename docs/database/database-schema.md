## 2. Thiết kế Cơ sở dữ liệu (Database Schema — PostgreSQL + PostGIS)

### 2.1. Schema `auth_schema` (Quản lý Người dùng)

#### Bảng `users`

| Tên trường           | Kiểu dữ liệu | Ràng buộc        | Mô tả                                                 |
| -------------------- | ------------ | ---------------- | ----------------------------------------------------- |
| `id`                 | UUID         | PK               | Mã định danh người dùng                               |
| `email`              | VARCHAR(255) | UNIQUE, NOT NULL | Email đăng nhập                                       |
| `phone`              | VARCHAR(20)  | UNIQUE           | Số điện thoại                                         |
| `password_hash`      | TEXT         | NOT NULL         | Mật khẩu đã băm (bcrypt)                              |
| `full_name`          | VARCHAR(100) |                  | Họ và tên                                             |
| `nickname`           | VARCHAR(50)  |                  | Biệt danh hiển thị                                    |
| `avatar_url`         | TEXT         |                  | Link ảnh đại diện                                     |
| `gender`             | VARCHAR(20)  |                  | Giới tính (`male`, `female`, `other`)                 |
| `dob`                | DATE         |                  | Ngày sinh                                             |
| `address`            | TEXT         |                  | Địa chỉ mặc định                                      |
| `preferences`        | JSONB        |                  | Khẩu vị và khu vực chọn từ trợ lý ảo Mầm (Onboarding) |
| `two_factor_enabled` | BOOLEAN      | DEFAULT `false`  | Trạng thái bảo mật 2 lớp                              |
| `created_at`         | TIMESTAMPTZ  | DEFAULT `NOW()`  | Thời điểm tạo tài khoản                               |

---

### 2.2. Schema `restaurant_schema` (Quản lý Quán ăn & Món ăn)

#### Bảng `categories`

| Tên trường  | Kiểu dữ liệu | Ràng buộc | Mô tả                                                      |
| ----------- | ------------ | --------- | ---------------------------------------------------------- |
| `id`        | SERIAL       | PK        | Mã danh mục                                                |
| `name`      | VARCHAR(100) | NOT NULL  | Tên danh mục (Hải sản, Món nước, Ăn vặt, Đặc sản, Đồ uống) |
| `slug`      | VARCHAR(100) | UNIQUE    | Đường dẫn thân thiện                                       |
| `icon_name` | VARCHAR(50)  |           | Tên icon hiển thị trên ứng dụng                            |

#### Bảng `restaurants`

| Tên trường      | Kiểu dữ liệu           | Ràng buộc       | Mô tả                                                           |
| --------------- | ---------------------- | --------------- | --------------------------------------------------------------- |
| `id`            | UUID                   | PK              | Mã quán ăn                                                      |
| `name`          | VARCHAR(200)           | NOT NULL        | Tên quán ăn                                                     |
| `address`       | TEXT                   | NOT NULL        | Địa chỉ chi tiết                                                |
| `latitude`      | DOUBLE PRECISION       | NOT NULL        | Vĩ độ                                                           |
| `longitude`     | DOUBLE PRECISION       | NOT NULL        | Kinh độ                                                         |
| `location`      | GEOGRAPHY(Point, 4326) |                 | Cột không gian PostGIS để tìm quán theo bán kính (`ST_DWithin`) |
| `cover_image`   | TEXT                   |                 | Ảnh bìa quán                                                    |
| `avg_rating`    | NUMERIC(2,1)           | DEFAULT `0.0`   | Điểm đánh giá trung bình                                        |
| `total_reviews` | INT                    | DEFAULT `0`     | Tổng số lượt đánh giá                                           |
| `created_at`    | TIMESTAMPTZ            | DEFAULT `NOW()` | Thời điểm tạo dữ liệu                                           |

#### Bảng `foods`

| Tên trường      | Kiểu dữ liệu | Ràng buộc             | Mô tả                                         |
| --------------- | ------------ | --------------------- | --------------------------------------------- |
| `id`            | UUID         | PK                    | Mã món ăn                                     |
| `restaurant_id` | UUID         | FK → `restaurants.id` | Quán phục vụ món này                          |
| `category_id`   | INT          | FK → `categories.id`  | Danh mục món ăn                               |
| `name`          | VARCHAR(200) | NOT NULL              | Tên món ăn (Bánh xèo tôm nhảy, Bún chả cá...) |
| `description`   | TEXT         |                       | Mô tả ngắn                                    |
| `price`         | INT          |                       | Giá tham khảo (VNĐ)                           |
| `image_url`     | TEXT         |                       | Ảnh món ăn                                    |
| `likes_count`   | INT          | DEFAULT `0`           | Tổng số lượt thả tim                          |
| `is_featured`   | BOOLEAN      | DEFAULT `false`       | Cờ đánh dấu món nổi bật                       |
| `created_at`    | TIMESTAMPTZ  | DEFAULT `NOW()`       | Thời điểm tạo dữ liệu                         |

---

### 2.3. Schema `review_schema` (Đánh giá, Tương tác & Thông báo)

#### Bảng `reviews`

| Tên trường      | Kiểu dữ liệu | Ràng buộc                      | Mô tả                                                     |
| --------------- | ------------ | ------------------------------ | --------------------------------------------------------- |
| `id`            | UUID         | PK                             | Mã bài đánh giá                                           |
| `user_id`       | UUID         | NOT NULL                       | ID người viết (tham chiếu logic tới `users.id`)           |
| `food_id`       | UUID         | NOT NULL                       | ID món ăn được đánh giá (tham chiếu logic tới `foods.id`) |
| `restaurant_id` | UUID         | NOT NULL                       | ID quán ăn                                                |
| `rating`        | NUMERIC(2,1) | CHECK (`1.0 <= rating <= 5.0`) | Số sao đánh giá                                           |
| `comment`       | TEXT         | NOT NULL                       | Nội dung nhận xét                                         |
| `images`        | JSONB        | DEFAULT `'[]'`                 | Mảng các URL ảnh đính kèm                                 |
| `likes_count`   | INT          | DEFAULT `0`                    | Số lượt thích bài đánh giá                                |
| `created_at`    | TIMESTAMPTZ  | DEFAULT `NOW()`                | Thời điểm tạo bài đánh giá                                |

#### Bảng `food_likes`

| Tên trường   | Kiểu dữ liệu | Ràng buộc    | Mô tả                |
| ------------ | ------------ | ------------ | -------------------- |
| `user_id`    | UUID         | PK (kết hợp) | ID người dùng        |
| `food_id`    | UUID         | PK (kết hợp) | ID món ăn được thích |
| `created_at` | TIMESTAMPTZ  |              | Thời điểm thả tim    |

**Khóa chính kép:** (`user_id`, `food_id`).

#### Bảng `notifications`

| Tên trường   | Kiểu dữ liệu | Ràng buộc       | Mô tả                   |
| ------------ | ------------ | --------------- | ----------------------- |
| `id`         | UUID         | PK              | Mã thông báo            |
| `user_id`    | UUID         |                 | ID người nhận thông báo |
| `title`      | VARCHAR(200) |                 | Tiêu đề thông báo       |
| `body`       | TEXT         |                 | Nội dung thông báo      |
| `type`       | VARCHAR(50)  |                 | Loại thông báo          |
| `is_read`    | BOOLEAN      | DEFAULT `false` | Trạng thái đã đọc       |
| `created_at` | TIMESTAMPTZ  |                 | Thời điểm tạo thông báo |
