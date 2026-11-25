# HƯỚNG DẪN CÀI ĐẶT VÀ CHẠY DỰ ÁN FRFS

Tài liệu này hướng dẫn các bước chuẩn bị môi trường, cài đặt thư viện và cấu hình cần thiết để chạy dự án FRFS sau khi clone mã nguồn từ GitHub.

## 1. Công cụ và phần mềm cần thiết

Trước khi bắt đầu, cần cài đặt các công cụ sau trên máy tính:

### 1.1. Node.js

Node.js được sử dụng để chạy môi trường JavaScript và quản lý các thư viện của dự án.

- Phiên bản yêu cầu: Node.js LTS v20 trở lên.
- Trang tải: https://nodejs.org/

Sau khi cài đặt, mở Terminal hoặc PowerShell và kiểm tra:

```bash
node -v
npm -v
```

### 1.2. Git

Git được sử dụng để clone mã nguồn, quản lý các nhánh và đồng bộ thay đổi giữa các thành viên trong nhóm.

- Trang tải: https://git-scm.com/

Kiểm tra cài đặt:

```bash
git --version
```

### 1.3. Expo Go

Expo Go được sử dụng để chạy thử ứng dụng trên điện thoại mà không cần cài đặt APK.

- Android: tải trên Google Play.
- iOS: tải trên App Store.

Sau khi khởi chạy dự án bằng Expo, sử dụng điện thoại quét mã QR được hiển thị trong Terminal để mở ứng dụng.

*Lưu ý: Expo Go chỉ tương thích với những phiên bản Expo SDK được ứng dụng Expo Go hiện tại hỗ trợ.*

### 1.4. Visual Studio Code

Sử dụng Visual Studio Code để mở mã nguồn, chỉnh sửa và quản lý các thành phần của dự án.

Có thể cài đặt thêm các Extension sau để hỗ trợ quá trình phát triển:

| Extension | Extension ID | Chức năng |
|---|---|---|
| Prettier - Code formatter | `esbenp.prettier-vscode` | Định dạng mã nguồn |
| ESLint | `dbaeumer.vscode-eslint` | Kiểm tra và phát hiện lỗi trong mã JavaScript/TypeScript |
| Expo Tools | `expo.vscode-expo-tools` | Hỗ trợ phát triển ứng dụng Expo |
| Thunder Client | `rangav.vscode-thunder-client` | Gửi request và kiểm tra REST API |
| Docker | `ms-azuretools.vscode-docker` | Quản lý và làm việc với Docker |

Các Extension này không bắt buộc phải cài đặt cùng lúc. Thành viên có thể cài đặt theo nhu cầu công việc.

### 1.5. Công cụ quản lý cơ sở dữ liệu

Có thể sử dụng một trong hai công cụ sau để kết nối và quản lý PostgreSQL:

- **DBeaver:** Giao diện trực quan, hỗ trợ nhiều hệ quản trị cơ sở dữ liệu.
- **pgAdmin:** Công cụ quản lý PostgreSQL.

### 1.6. Docker Desktop

Docker Desktop được sử dụng khi cần chạy Backend và Database trong các container trên máy tính cá nhân.

Trang tải: https://www.docker.com/

Đây là công cụ tùy chọn, chỉ cần cài đặt khi sử dụng cấu hình Docker của dự án.

---

## 2. Cấu hình biến môi trường (.env)

Các biến môi trường được sử dụng để lưu thông tin cấu hình cần thiết cho từng thành phần của ứng dụng, chẳng hạn như địa chỉ API hoặc thông tin kết nối dịch vụ.

Sau khi clone repository, kiểm tra các file `.env.example` có sẵn trong dự án. Dựa vào những file này để tạo file `.env` tương ứng trước khi chạy ứng dụng.

### 2.1. Cấu hình cho Mobile App

**Vị trí file:**

```text
apps/mobile/.env
```

Tại thư mục gốc của dự án, chạy lệnh:

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

Sau khi tạo file `.env`, mở file và kiểm tra các biến môi trường. Điền giá trị phù hợp với môi trường đang sử dụng theo hướng dẫn trong file mẫu.

Không nên tự ý thay đổi tên biến môi trường nếu chưa kiểm tra những vị trí đang sử dụng chúng trong mã nguồn.

**Lưu ý:**
- File `.env` chứa cấu hình riêng của môi trường chạy ứng dụng.
- Không đưa thông tin bí mật như mật khẩu, API secret hoặc private key lên GitHub.
- File `.env.example` chỉ chứa tên biến và giá trị mẫu để các thành viên dựa vào đó cấu hình môi trường cá nhân.
