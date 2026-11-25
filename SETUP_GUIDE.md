# 🛠️ Hướng dẫn Cài đặt & Chạy Dự án (FRFS Developer Setup Guide)

Tài liệu này hướng dẫn chi tiết cách cài đặt công cụ, cấu hình môi trường và chạy toàn bộ dự án **FRFS** sau khi `git clone`.

---

## 1. Công cụ cần cài đặt trước (Prerequisites)

Đảm bảo máy tính của bạn đã cài đặt đầy đủ các phần mềm sau:

1. **Node.js (Bản LTS v20 trở lên):** [Tải tại nodejs.org](https://nodejs.org/)
   - Kiểm tra sau khi cài: `node -v` và `npm -v`
2. **Git:** [Tải tại git-scm.com](https://git-scm.com/)
3. **Ứng dụng Expo Go (trên điện thoại):**
   - Tải **Expo Go** trên App Store (iOS) hoặc Google Play (Android) để quét mã QR chạy thử app trực tiếp trên thiết bị thật.
4. **Visual Studio Code & Bộ Extension hỗ trợ:**
   - Mở dự án bằng VS Code và cài các extension sau để đồng bộ format và test API:
     - **Prettier - Code formatter** (`esbenp.prettier-vscode`)
     - **ESLint** (`dbaeumer.vscode-eslint`)
     - **Expo Tools** (`expo.vscode-expo-tools`)
     - **Thunder Client** (`rangav.vscode-thunder-client`) — Test REST API trực tiếp trong VS Code.
     - **Docker** (`ms-azuretools.vscode-docker`)
5. **DBeaver hoặc pgAdmin (Tùy chọn):** Công cụ kết nối và xem dữ liệu PostgreSQL trực quan.
6. **Docker Desktop (Tùy chọn):** [Tải tại docker.com](https://www.docker.com/) — Dùng khi muốn chạy toàn bộ Backend và Database bằng container ở máy local.

---

## 2. Cấu hình biến môi trường (`.env`)

Sau khi clone repository về máy, bạn cần tạo các file `.env` từ file mẫu `.env.example` _(tuyệt đối không đẩy file `.env` lên Git)_:

### Bước 2.1: Cấu hình cho Mobile App (`mobile/.env`)

Chạy lệnh tại thư mục gốc dự án:

```bash
cp mobile/.env.example mobile/.env
```
