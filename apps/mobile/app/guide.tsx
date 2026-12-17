import React from "react";
import { DocScreen, type DocSection } from "../src/components/DocScreen";

const GUIDE: DocSection[] = [
  {
    title: "Khám phá quán trên bản đồ",
    icon: "map-outline",
    bullets: [
      "Trang chủ hiển thị bản đồ các quán ăn đã được duyệt.",
      "Bấm nút định vị để quay về vị trí của bạn (cần cho phép quyền vị trí).",
      "Bấm vào một quán để xem ảnh, điểm đánh giá và bình luận.",
      "Bấm \"Chỉ đường\" để mở Google Maps dẫn đường tới quán.",
    ],
  },
  {
    title: "Tìm kiếm",
    icon: "search-outline",
    bullets: [
      "Dùng thanh tìm kiếm để tìm theo tên quán hoặc món ăn.",
      "Chọn danh mục (Món nước, Hải sản, Ăn vặt...) để lọc nhanh.",
    ],
  },
  {
    title: "Đăng quán ăn mới",
    icon: "add-circle-outline",
    bullets: [
      "Bấm nút + ở giữa thanh điều hướng.",
      "Nhập tên quán, chọn vị trí trên bản đồ, thêm ảnh và mô tả.",
      "Bài đăng sẽ chờ quản trị viên duyệt, thường trong thời gian ngắn. Trong lúc chờ, bài chỉ hiện trong Hồ sơ của bạn với nhãn \"Đang chờ duyệt\".",
      "Bạn sẽ nhận thông báo khi bài được duyệt hoặc bị từ chối (kèm lý do).",
    ],
  },
  {
    title: "Viết đánh giá",
    icon: "star-outline",
    bullets: [
      "Mở một quán, chọn số sao và viết cảm nhận.",
      "Đánh giá chỉ có chữ sẽ hiện ngay cho mọi người.",
      "Đánh giá có kèm ảnh sẽ chờ duyệt; trong lúc chờ chỉ mình bạn thấy.",
      "Bạn có thể trả lời đánh giá của người khác.",
    ],
  },
  {
    title: "Xếp hạng & thông báo",
    icon: "heart-outline",
    bullets: [
      "Tab trái tim là bảng xếp hạng các quán được đánh giá cao nhất, có thể lọc theo loại món.",
      "Tab chuông hiển thị thông báo: đánh giá mới trên quán của bạn, câu trả lời, kết quả kiểm duyệt.",
    ],
  },
  {
    title: "Tài khoản",
    icon: "person-circle-outline",
    bullets: [
      "Sửa thông tin cá nhân, ảnh đại diện trong Hồ sơ.",
      "Đổi mật khẩu và bật xác thực 2 lớp trong Cài đặt → Bảo mật.",
    ],
  },
];

export default function GuideScreen() {
  return (
    <DocScreen
      title="Hướng dẫn sử dụng"
      intro="Một vài bước để bắt đầu với FRFS – khám phá ẩm thực Quy Nhơn."
      sections={GUIDE}
    />
  );
}
