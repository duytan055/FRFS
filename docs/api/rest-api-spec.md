## 3. Đặc tả REST API Endpoints (API Specification)

**Base URL:**

```text
http://<HOST>:8000/api/v1
```

**Header xác thực (áp dụng cho các route yêu cầu đăng nhập):**

```http
Authorization: Bearer <access_token>
```

### 3.1. Auth & User Service (`/auth`, `/users`)

| Method  | Endpoint                    | Mô tả                                                                 | Auth  |
| ------- | --------------------------- | --------------------------------------------------------------------- | ----- |
| `POST`  | `/auth/register`            | Đăng ký tài khoản mới (`email`, `password`, `fullName`)               | Không |
| `POST`  | `/auth/login`               | Đăng nhập và nhận `accessToken`                                       | Không |
| `POST`  | `/auth/verify-otp`          | Xác thực mã OTP (đăng ký / quên mật khẩu / 2FA)                       | Không |
| `GET`   | `/users/me`                 | Lấy thông tin hồ sơ người dùng hiện tại                               | Có    |
| `PATCH` | `/users/me`                 | Cập nhật thông tin cá nhân (`nickname`, `avatar`, `dob`, `gender`...) | Có    |
| `PATCH` | `/users/me/onboarding`      | Lưu lựa chọn khẩu vị và vị trí từ trợ lý ảo Mầm                       | Có    |
| `POST`  | `/users/me/change-password` | Đổi mật khẩu tài khoản                                                | Có    |

---

### 3.2. Restaurant & Food Service (`/categories`, `/restaurants`, `/foods`)

| Method | Endpoint              | Mô tả                                                                | Auth  |
| ------ | --------------------- | -------------------------------------------------------------------- | ----- |
| `GET`  | `/categories`         | Lấy danh sách toàn bộ danh mục món ăn                                | Không |
| `GET`  | `/foods`              | Tìm kiếm và lọc món ăn (`?q=`, `?categoryId=`, `?featured=true`)     | Không |
| `GET`  | `/foods/:id`          | Lấy chi tiết món ăn kèm thông tin quán và tọa độ                     | Không |
| `GET`  | `/restaurants/nearby` | Tìm quán ăn quanh vị trí hiện tại (`?lat=13.78&lng=109.22&radius=3`) | Không |
| `POST` | `/foods`              | Tạo bài đăng giới thiệu món ăn / quán ăn mới                         | Có    |

---

### 3.3. Review & Interaction Service (`/reviews`, `/notifications`)

| Method | Endpoint                 | Mô tả                                                 | Auth  |
| ------ | ------------------------ | ----------------------------------------------------- | ----- |
| `GET`  | `/foods/:foodId/reviews` | Lấy danh sách đánh giá của một món ăn (có phân trang) | Không |
| `POST` | `/foods/:foodId/reviews` | Gửi bài đánh giá mới (`rating`, `comment`, `images`)  | Có    |
| `POST` | `/foods/:foodId/like`    | Thả tim / Bỏ thích món ăn (Toggle)                    | Có    |
| `GET`  | `/users/me/reviews`      | Lấy danh sách bài đánh giá cá nhân đã đăng            | Có    |
| `GET`  | `/notifications`         | Lấy danh sách thông báo của người dùng                | Có    |

---

### 3.4. Định dạng Response chuẩn (Standard JSON Response)

Tất cả API sử dụng cấu trúc JSON thống nhất để client dễ dàng xử lý kết quả trả về từ server.

#### 3.4.1. Response thành công (`200 OK` / `201 Created`)

```json
{
  "success": true,
  "message": "Lấy dữ liệu thành công",
  "data": {
    ...
  }
}
```

#### 3.4.2. Response lỗi (`400 Bad Request` / `401 Unauthorized` / `404 Not Found` / `500 Internal Server Error`)

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại."
  }
}
```
