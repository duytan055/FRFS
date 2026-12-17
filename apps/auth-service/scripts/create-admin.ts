// Tạo (hoặc nâng cấp) tài khoản quản trị cho trang admin-web.
// Cách dùng (trong apps/auth-service):
//   npx tsx --env-file=.env scripts/create-admin.ts <email> <mật khẩu> [họ tên]
// - Email chưa có: tạo tài khoản mới, đã xác thực, role ADMIN.
// - Email đã có: chuyển role thành ADMIN, mở khoá, đặt lại mật khẩu theo tham số.
// Không lưu mật khẩu trong code / repo.
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/db";

async function main() {
  const [emailArg, password, fullNameArg] = process.argv.slice(2);
  const email = String(emailArg || "").trim().toLowerCase();

  if (!email || !email.includes("@") || !password) {
    console.error(
      "Cách dùng: npx tsx --env-file=.env scripts/create-admin.ts <email> <mật khẩu> [họ tên]",
    );
    process.exit(1);
  }
  if (password.length < 6) {
    console.error("Mật khẩu cần tối thiểu 6 ký tự.");
    process.exit(1);
  }

  const fullName = (fullNameArg || "Quản trị viên").trim();
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await prisma.user.findUnique({ where: { email } });

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: {
          role: "ADMIN",
          status: "ACTIVE",
          isVerified: true,
          passwordHash,
        },
      })
    : await prisma.user.create({
        data: {
          email,
          passwordHash,
          isVerified: true,
          hasCompletedOnboarding: true,
          role: "ADMIN",
          profile: { create: { fullName } },
        },
      });

  console.log(
    `${existing ? "Đã nâng cấp" : "Đã tạo"} tài khoản admin: ${user.email} (id ${user.id})`,
  );
}

main()
  .catch((err) => {
    console.error("Lỗi:", err?.message || err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
