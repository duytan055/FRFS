import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { DocScreen, type DocSection } from "../src/components/DocScreen";

const UPDATED_AT = "17/12/2026";

const TERMS: DocSection[] = [
  {
    title: "Giới thiệu",
    paragraphs: [
      "FRFS là ứng dụng giúp bạn khám phá, chia sẻ và đánh giá các quán ăn tại Quy Nhơn. Khi tạo tài khoản hoặc sử dụng FRFS, bạn đồng ý với các điều khoản dưới đây.",
    ],
  },
  {
    title: "Tài khoản",
    bullets: [
      "Bạn cần cung cấp email hợp lệ và chịu trách nhiệm bảo mật mật khẩu của mình.",
      "Mỗi người chỉ nên dùng một tài khoản; không mạo danh người khác.",
      "Bạn có thể đăng nhập bằng email/mật khẩu hoặc tài khoản Google.",
    ],
  },
  {
    title: "Nội dung bạn đăng",
    bullets: [
      "Bài đăng quán ăn và hình ảnh phải đúng sự thật, do bạn chụp hoặc có quyền sử dụng.",
      "Đánh giá phải trung thực, dựa trên trải nghiệm thật của bạn.",
      "Không đăng nội dung phản cảm, bạo lực, lừa đảo, quảng cáo trá hình, xúc phạm hay vi phạm pháp luật.",
      "Bạn vẫn sở hữu nội dung của mình, nhưng cho phép FRFS hiển thị nội dung đó trong ứng dụng.",
    ],
  },
  {
    title: "Kiểm duyệt",
    bullets: [
      "Mọi bài đăng quán ăn mới đều được quản trị viên duyệt trước khi hiển thị trên bản đồ.",
      "Đánh giá có kèm hình ảnh sẽ chờ duyệt; đánh giá chỉ có chữ được hiển thị ngay.",
      "Quản trị viên có thể từ chối hoặc xoá nội dung vi phạm và sẽ thông báo lý do cho bạn.",
      "Tài khoản vi phạm nhiều lần có thể bị khoá.",
    ],
  },
  {
    title: "Giới hạn trách nhiệm",
    paragraphs: [
      "Thông tin quán ăn và đánh giá do người dùng đóng góp, chỉ mang tính tham khảo. FRFS không chịu trách nhiệm về chất lượng, giá cả hay dịch vụ của các quán. Chỉ đường được cung cấp qua Google Maps.",
    ],
  },
  {
    title: "Thay đổi điều khoản",
    paragraphs: [
      "FRFS có thể cập nhật điều khoản khi ứng dụng thay đổi. Phiên bản mới nhất luôn có trong mục Hồ sơ → Điều khoản & Chính sách.",
    ],
  },
];

const PRIVACY: DocSection[] = [
  {
    title: "Thông tin chúng tôi thu thập",
    bullets: [
      "Thông tin tài khoản: email, họ tên, mật khẩu (được mã hoá, không ai đọc được).",
      "Thông tin hồ sơ bạn tự nhập: ngày sinh, giới tính, địa chỉ, ảnh đại diện, sở thích ăn uống.",
      "Nội dung bạn đăng: bài đăng quán ăn, hình ảnh, đánh giá, bình luận.",
      "Vị trí: chỉ khi bạn cho phép, để hiển thị vị trí của bạn trên bản đồ và gợi ý quán gần bạn.",
    ],
  },
  {
    title: "Chúng tôi dùng thông tin để",
    bullets: [
      "Đăng nhập, xác thực email và bảo vệ tài khoản (mã OTP).",
      "Hiển thị quán ăn, đánh giá và gợi ý phù hợp với bạn.",
      "Gửi thông báo khi có người đánh giá quán của bạn hoặc khi nội dung được duyệt.",
      "Kiểm duyệt nội dung để giữ cộng đồng an toàn.",
    ],
  },
  {
    title: "Vị trí của bạn",
    paragraphs: [
      "Vị trí chỉ được dùng trên thiết bị để hiển thị bản đồ và chỉ đường. FRFS không lưu lịch sử di chuyển của bạn. Bạn có thể tắt quyền vị trí bất cứ lúc nào trong cài đặt điện thoại.",
    ],
  },
  {
    title: "Chia sẻ thông tin",
    bullets: [
      "Tên, ảnh đại diện, bài đăng và đánh giá đã duyệt được hiển thị công khai cho người dùng khác.",
      "Email, ngày sinh, địa chỉ và mật khẩu không bao giờ được hiển thị công khai.",
      "FRFS không bán dữ liệu của bạn. Dữ liệu chỉ được xử lý bởi các dịch vụ kỹ thuật cần thiết để vận hành ứng dụng (máy chủ, lưu trữ ảnh, gửi email, đăng nhập Google).",
    ],
  },
  {
    title: "Quyền của bạn",
    bullets: [
      "Xem và sửa thông tin cá nhân trong mục Hồ sơ và Cài đặt.",
      "Xoá bài đăng và đánh giá của mình.",
      "Yêu cầu xoá tài khoản và toàn bộ dữ liệu bằng cách liên hệ nhóm phát triển FRFS.",
    ],
  },
];

export default function LegalScreen() {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const active = tab === "privacy" ? "privacy" : "terms";

  const switcher = (
    <View style={styles.segment}>
      {(
        [
          ["terms", "Điều khoản dịch vụ"],
          ["privacy", "Quyền riêng tư"],
        ] as const
      ).map(([key, label]) => (
        <TouchableOpacity
          key={key}
          style={[styles.segBtn, active === key && styles.segActive]}
          onPress={() => router.setParams({ tab: key })}
        >
          <Text style={[styles.segText, active === key && styles.segTextActive]}>
            {label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <DocScreen
      key={active}
      title="Điều khoản & Chính sách"
      top={switcher}
      updatedAt={UPDATED_AT}
      sections={active === "terms" ? TERMS : PRIVACY}
    />
  );
}

const styles = StyleSheet.create({
  segment: {
    flexDirection: "row",
    backgroundColor: "#F0F2F1",
    borderRadius: 999,
    padding: 4,
    marginBottom: 14,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 999,
    alignItems: "center",
  },
  segActive: { backgroundColor: "#198762" },
  segText: { fontSize: 13, fontWeight: "700", color: "#555" },
  segTextActive: { color: "#FFFFFF" },
});
