# FRFS
## 1. Giới thiệu dự án

FRFS là hệ thống hỗ trợ khám phá, tìm kiếm, chia sẻ và quản lý thông tin về địa điểm ăn uống. Dự án được tổ chức theo kiến trúc Monorepo và Microservices nhằm đảm bảo khả năng mở rộng, bảo trì và phát triển độc lập các thành phần.

### Mục tiêu tài liệu

README này cung cấp hướng dẫn thống nhất cho tất cả thành viên tham gia phát triển FRFS, bao gồm:

- Quy định quản lý Git và phân chia Branch.
- Quy trình làm việc và tích hợp mã nguồn.
- Cấu trúc thư mục dự án.
- Danh sách phần mềm và công cụ cần thiết.
- Hướng dẫn cài đặt môi trường phát triển.
- Hướng dẫn cài đặt dependencies và chạy ứng dụng.
- Các quy định về bảo mật và quản lý cấu hình.

---

# 2. Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Mobile Application | React Native, Expo |
| Programming Language | TypeScript |
| Mobile Navigation | Expo Router |
| Backend | NestJS (theo kế hoạch kiến trúc) |
| Database | PostgreSQL |
| Geospatial Database | PostGIS |
| Cache | Redis |
| Message Broker | RabbitMQ |
| API Communication | REST API |
| Version Control | Git, GitHub |
| Containerization | Docker, Docker Compose |

*Lưu ý: Các công nghệ Backend và Infrastructure sẽ được cập nhật theo cấu hình triển khai thực tế.*

---

# 3. Quy định quản lý Git Branch

Dự án sử dụng Git Flow đơn giản để quản lý mã nguồn và kiểm soát quá trình tích hợp giữa các thành phần.

## 3.1. Danh sách các Branch

| Branch | Chức năng | Quyền chỉnh sửa |
|---|---|---|
| `main` | Phiên bản ổn định của dự án | Chỉ merge qua PR |
| `develop` | Branch tích hợp các tính năng | Chỉ merge qua PR |
| `feature/mobile-*` | Phát triển Mobile App | Được phép |
| `feature/api-gateway` | Phát triển API Gateway | Được phép |
| `feature/auth-service` | Phát triển Authentication Service | Được phép |
| `feature/restaurant-service` | Phát triển Restaurant Service | Được phép |
| `feature/*` | Các tính năng mới khác | Được phép |
| `fix/*` | Sửa lỗi trong quá trình phát triển | Được phép |
| `hotfix/*` | Sửa lỗi nghiêm trọng trên phiên bản production | Được phép |

### 3.2. Quy định đối với từng Branch

**main**
- Là branch chính thức chứa mã nguồn ổn định.
- Không được phép commit hoặc push trực tiếp.
- Không sử dụng để phát triển tính năng mới.
- Chỉ nhận mã nguồn từ Pull Request đã được kiểm tra và phê duyệt.
- Không tự ý thay đổi lịch sử commit.

**develop**
- Là branch tích hợp các tính năng đã hoàn thành.
- Không được phép phát triển trực tiếp trên branch này.
- Không push trực tiếp.
- Các tính năng phải được kiểm tra trước khi merge vào develop.
- Là nguồn tạo branch feature mới.

**feature/**
- Dùng để phát triển chức năng hoặc thành phần cụ thể.
- Mỗi công việc nên có một branch riêng.
- Không được merge trực tiếp vào main.
- Sau khi hoàn thành, tạo Pull Request để merge vào develop.
- Sau khi merge thành công, xóa branch feature đã hoàn thành.

### 3.3. Quy tắc đặt tên Branch

Sử dụng chữ thường, không dấu, không khoảng trắng và phân tách bằng dấu gạch ngang.

Ví dụ:

```text
feature/mobile-setup
feature/mobile-auth
feature/mobile-home
feature/api-gateway
feature/auth-service
feature/restaurant-service

fix/mobile-navigation
fix/auth-validation

hotfix/payment-error
```

Không sử dụng các tên chung chung như:

```text
test
new
update
branch1
my-code
```

---

# 4. Quy trình làm việc với Git

## 4.1. Clone Repository

```bash
git clone <REPOSITORY_URL>
cd FRFS
```

## 4.2. Kiểm tra các Branch

```bash
git branch -a
```

## 4.3. Chuyển sang develop

```bash
git switch develop
git pull origin develop
```

## 4.4. Tạo Branch cho công việc mới

Ví dụ phát triển giao diện Mobile:

```bash
git switch -c feature/mobile-ui
```

Ví dụ phát triển Authentication Service:

```bash
git switch -c feature/auth-service
```

## 4.5. Commit mã nguồn

Sử dụng quy ước Conventional Commits:

| Prefix | Ý nghĩa |
|---|---|
| `feat` | Thêm chức năng |
| `fix` | Sửa lỗi |
| `docs` | Cập nhật tài liệu |
| `refactor` | Tái cấu trúc code |
| `style` | Điều chỉnh định dạng |
| `test` | Bổ sung hoặc sửa test |
| `chore` | Công việc cấu hình, bảo trì |

Ví dụ:

```bash
git add .
git commit -m "feat(mobile): implement login screen"
```

```bash
git commit -m "fix(auth): validate user credentials"
```

```bash
git commit -m "docs: update installation guide"
```

## 4.6. Push Branch lên GitHub

```bash
git push -u origin feature/mobile-ui
```

## 4.7. Pull Request và Merge

Quy trình tích hợp mã nguồn:

```text
feature/*
     |
     v
Pull Request
     |
     v
Code Review
     |
     v
Run Tests
     |
     v
Merge vào develop
     |
     v
Integration Testing
     |
     v
Pull Request
     |
     v
Merge vào main
```

### Quy định Merge

- Feature branch chỉ được merge vào develop.
- Không merge feature trực tiếp vào main.
- Chỉ merge khi code đã được kiểm tra.
- Không tự ý merge khi còn conflict.
- Thành viên phụ trách phải kiểm tra kết quả sau khi merge.
- Việc merge develop vào main cần được phê duyệt.

### Quy định bảo vệ Branch

Khuyến nghị bật Branch Protection Rules trên GitHub:

**main**
- Require a pull request before merging.
- Require approvals.
- Require status checks to pass.
- Block force pushes.
- Block deletion.

**develop**
- Require a pull request before merging.
- Require status checks to pass.
- Block force pushes.

---

# 5. Cấu trúc thư mục dự án

Cấu trúc Monorepo dự kiến:

RFS/
├── .github/                  # GitHub workflows và templates
│
├── apps/                     # Các ứng dụng và microservices
│   ├── api-gateway/          # API Gateway
│   ├── auth-service/         # Xác thực và phân quyền
│   ├── favorite-service/     # Quản lý danh sách yêu thích
│   ├── food-service/         # Quản lý món ăn
│   ├── media-service/        # Quản lý hình ảnh và media
│   ├── mobile/               # Ứng dụng di động
│   ├── restaurant-service/   # Quản lý nhà hàng
│   ├── review-service/       # Quản lý đánh giá
│   ├── search-service/       # Tìm kiếm
│   └── user-service/         # Quản lý thông tin người dùng
│
├── packages/                 # Các package dùng chung
│   ├── eslint-config/
│   ├── shared-config/
│   ├── shared-dto/
│   ├── shared-types/
│   └── tsconfig/
│
├── infrastructure/           # Cấu hình hạ tầng
├── docs/                     # Tài liệu dự án
├── scripts/                  # Các script hỗ trợ
│
├── package.json              # Cấu hình Monorepo
├── pnpm-lock.yaml            # Khóa phiên bản dependencies
├── pnpm-workspace.yaml       # Khai báo workspace
├── turbo.json                # Cấu hình Turborepo
├── tsconfig.base.json        # TypeScript config dùng chung
├── .gitignore
└── README.md

Lưu ý: Đây là cấu trúc định hướng. Không tự ý tạo hoặc di chuyển các thư mục nếu chưa thống nhất với cấu trúc thực tế của repository.

---

# 6. Phần mềm và công cụ cần cài đặt

Các thành viên cần chuẩn bị môi trường phát triển trước khi tham gia dự án.

## 6.1. Công cụ bắt buộc

| Phần mềm | Mục đích | Link |
|---|---|---|
| Git | Quản lý mã nguồn | https://git-scm.com/ |
| Node.js LTS | Môi trường chạy JavaScript | https://nodejs.org/ |
| Visual Studio Code | IDE phát triển | https://code.visualstudio.com/ |
| Android Studio | Android SDK và Emulator | https://developer.android.com/studio |
| PostgreSQL | Hệ quản trị cơ sở dữ liệu | https://www.postgresql.org/ |
| Docker Desktop | Chạy các dịch vụ container | https://www.docker.com/products/docker-desktop/ |

Các công cụ hỗ trợ tùy theo nhiệm vụ:

| Công cụ | Mục đích |
|---|---|
| pgAdmin 4 | Quản lý PostgreSQL |
| Postman | Kiểm thử REST API |
| DBeaver | Quản lý cơ sở dữ liệu |
| GitHub Desktop | Hỗ trợ thao tác Git |
| Redis Insight | Quản lý và quan sát Redis |

## 6.2. Kiểm tra môi trường

Sau khi cài đặt Git và Node.js, mở Terminal và chạy:

```bash
git --version
node --version
npm --version
```

Kiểm tra Android SDK:

```bash
adb version
adb devices
```

Kiểm tra Docker:

```bash
docker --version
docker compose version
```

Kiểm tra PostgreSQL:

```bash
psql --version
```

Lưu ý:
- Sử dụng cùng phiên bản Node.js và các công cụ chính trong nhóm.
- Cấu hình Android SDK và Platform Tools trong biến môi trường PATH.
- Cài đặt JDK tương thích với Android Gradle Plugin của dự án khi cần build Android native.
- Không cần cài đặt toàn bộ công cụ hỗ trợ nếu không sử dụng đến.

---

# 7. Hướng dẫn cài đặt và chạy Mobile Application

## 7.1. Công nghệ Mobile hiện tại

Mobile Application đang sử dụng:

| Package | Phiên bản |
|---|---|
| Expo | ~58.0.26 |
| React | 19.3.0 |
| React Native | 0.88.1 |
| Expo Router | ~58.0.32 |
| TypeScript | ~6.0.3 |
| React Native Reanimated | 4.7.1 |

## 7.2. Cài đặt dependencies

Tại thư mục dự án:

```bash
cd FRFS
```

Cài dependencies theo package manager và lockfile chính thức của Monorepo.

Không tự ý sử dụng npm, yarn hoặc pnpm xen kẽ nhau. Ưu tiên package manager đã được cấu hình tại thư mục gốc.

## 7.3. Chạy Mobile Application

Mở Android Studio và khởi động Android Emulator.

Mở Terminal:

```bash
cd apps/mobile
```

Chạy ứng dụng:

```bash
npm run android
```

Hoặc:

```bash
npx expo start
```

Sau đó nhấn `a` để mở ứng dụng trên Android Emulator.

## 7.4. Các lưu ý khi phát triển Mobile

- Không tự ý thay đổi phiên bản Expo SDK.
- Không nâng cấp React hoặc React Native nếu chưa kiểm tra tương thích.
- Ưu tiên sử dụng `npx expo install <package>` để cài package tương thích với Expo.
- Không chỉnh sửa trực tiếp các file cấu hình quan trọng nếu chưa thống nhất.
- Sử dụng TypeScript cho các thành phần mới.

---

# 8. Hướng dẫn Backend và Infrastructure

Phần Backend sẽ được triển khai theo kiến trúc Microservices.

## 8.1. API Gateway

Chịu trách nhiệm:
- Tiếp nhận request từ Mobile Application.
- Điều hướng request đến các Microservices.
- Xử lý xác thực và phân quyền theo thiết kế.
- Quản lý luồng giao tiếp giữa Client và Backend.

## 8.2. Authentication Service

Chịu trách nhiệm:
- Đăng ký tài khoản.
- Đăng nhập.
- Xác thực người dùng.
- Quản lý access token và refresh token.
- Quản lý thông tin xác thực.

## 8.3. Restaurant Service

Chịu trách nhiệm:
- Quản lý thông tin nhà hàng.
- Quản lý địa chỉ và vị trí địa lý.
- Tìm kiếm nhà hàng.
- Quản lý thông tin món ăn liên quan.

## 8.4. Infrastructure

Các thành phần hạ tầng dự kiến:
- PostgreSQL và PostGIS: lưu trữ dữ liệu và dữ liệu địa lý.
- Redis: caching.
- RabbitMQ: giao tiếp bất đồng bộ giữa các dịch vụ.
- Docker Compose: quản lý môi trường chạy các dịch vụ.

Hướng dẫn cài đặt và chạy từng service sẽ được bổ sung khi các module Backend được khởi tạo chính thức.

---

# 9. Quy định về Environment Variables và bảo mật

Mỗi service có thể sử dụng file `.env` riêng để cấu hình môi trường.

Ví dụ:

```env
NODE_ENV=development
PORT=3000

DATABASE_URL=
REDIS_URL=
JWT_SECRET=
```

Quy định:
- Không commit file `.env` chứa thông tin bí mật.
- Không đưa mật khẩu database, API key hoặc JWT secret lên GitHub.
- Cần cung cấp `.env.example` để các thành viên biết cấu trúc biến môi trường.
- Mỗi thành viên tự cấu hình file `.env` trên máy cá nhân.
- Không chia sẻ thông tin đăng nhập production trong repository.

---

# 10. Quy định trong quá trình phát triển

1. Mỗi thành viên phải làm việc trên branch riêng.
2. Không commit trực tiếp lên main và develop.
3. Không tự ý xóa hoặc đổi tên các thư mục quan trọng.
4. Không tự ý thay đổi package version nếu chưa thống nhất.
5. Phải cập nhật README khi có thay đổi lớn về cấu trúc hoặc quy trình cài đặt.
6. Code phải được kiểm tra trước khi tạo Pull Request.
7. Không commit các thư mục build, cache hoặc dependencies như `node_modules`.
8. Các thay đổi liên quan đến API phải được cập nhật tài liệu.
9. Khi gặp conflict, phải kiểm tra và xử lý trước khi merge.
10. Mỗi thành viên chịu trách nhiệm kiểm tra phần code mình thay đổi.

---

# 11. Checklist dành cho thành viên mới

Khi tham gia dự án, hãy hoàn thành lần lượt:

- [ ] Cài đặt Git.
- [ ] Cài đặt Node.js LTS.
- [ ] Cài đặt Visual Studio Code.
- [ ] Cài đặt Android Studio và Android SDK nếu phát triển Mobile.
- [ ] Cài đặt PostgreSQL và pgAdmin nếu làm việc với Database.
- [ ] Cài đặt Docker Desktop nếu làm việc với Infrastructure.
- [ ] Clone repository FRFS.
- [ ] Kiểm tra các branch hiện có.
- [ ] Chuyển sang develop.
- [ ] Cài đặt dependencies theo hướng dẫn.
- [ ] Cấu hình file môi trường.
- [ ] Chạy thử ứng dụng hoặc service phụ trách.
- [ ] Tạo feature branch trước khi bắt đầu code.

---

# 12. Liên kết và tài liệu tham khảo

- Git Documentation: https://git-scm.com/doc
- GitHub Documentation: https://docs.github.com/
- Expo Documentation: https://docs.expo.dev/
- React Native Documentation: https://reactnative.dev/docs/getting-started
- TypeScript Documentation: https://www.typescriptlang.org/docs/
- NestJS Documentation: https://docs.nestjs.com/
- PostgreSQL Documentation: https://www.postgresql.org/docs/
- Docker Documentation: https://docs.docker.com/

---

**FRFS Development Team**

*Consistent workflow – Clean code – Collaborative development – Scalable architecture*
