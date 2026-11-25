5. Quy chuẩn làm việc nhóm (Git & Coding Conventions)
   Nhánh Git (Branching):

main: Code ổn định đã kiểm thử.

dev: Nhánh tích hợp chính của nhóm.

feat/<tên-tính-năng>: Nhánh phát triển tính năng mới (ví dụ: feat/restaurant-api, feat/review-crud).

Bảo mật: Tuyệt đối không commit file .env, API Secret hoặc mật khẩu Database lên repository. Luôn cập nhật file .env.example khi thêm biến môi trường mới.
