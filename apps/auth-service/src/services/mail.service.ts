export type OtpPurpose =
  | "REGISTER"
  | "RESET_PASSWORD"
  | "FORGOT_PASSWORD"
  | "CHANGE_PASSWORD"
  | "CHANGE_EMAIL"
  | "2FA";

function getOtpMailContent(purpose: OtpPurpose): {
  subject: string;
  actionText: string;
} {
  switch (purpose) {
    case "REGISTER":
      return {
        subject: "Mã OTP xác thực đăng ký tài khoản",
        actionText: "hoàn tất đăng ký tài khoản",
      };
    case "FORGOT_PASSWORD":
    case "RESET_PASSWORD":
      return {
        subject: "Mã OTP khôi phục mật khẩu",
        actionText: "đặt lại mật khẩu mới",
      };
    case "CHANGE_PASSWORD":
      return {
        subject: "Mã OTP xác nhận đổi mật khẩu",
        actionText: "đổi mật khẩu tài khoản",
      };
    case "CHANGE_EMAIL":
      return {
        subject: "Mã OTP xác nhận địa chỉ email mới",
        actionText: "cập nhật địa chỉ email mới cho tài khoản",
      };
    case "2FA":
    default:
      return {
        subject: "Mã OTP xác thực đăng nhập",
        actionText: "xác thực bảo mật tài khoản",
      };
  }
}

function buildOtpHtml(
  code: string,
  actionText: string,
  expiresMinutes: number,
): string {
  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1f2937; max-width: 480px; margin: 0 auto; padding: 20px;">
      <h2 style="margin: 0 0 12px; color: #198762;">Xác thực mã OTP</h2>
      <p style="margin: 0 0 12px;">Sử dụng mã OTP bên dưới để ${actionText}:</p>
      <div style="font-size: 28px; font-weight: 700; letter-spacing: 6px; background: #e6f4ef; color: #198762; padding: 14px 18px; border-radius: 10px; text-align: center; margin: 16px 0;">
        ${code}
      </div>
      <p style="margin: 0 0 8px; font-size: 13px; color: #4b5563;">
        Mã có hiệu lực trong <strong>${expiresMinutes} phút</strong>. Không chia sẻ mã này cho bất kỳ ai.
      </p>
      <p style="margin: 0; font-size: 12px; color: #6b7280;">
        Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email.
      </p>
    </div>
  `;
}

export const sendOtpEmail = async (
  email: string,
  code: string,
  purpose: OtpPurpose,
  expiresMinutes = 5,
): Promise<void> => {
  const to = email.trim().toLowerCase();
  const provider = (process.env.MAIL_PROVIDER || "resend").trim().toLowerCase();
  const from = process.env.MAIL_FROM?.trim();
  const { subject, actionText } = getOtpMailContent(purpose);
  const html = buildOtpHtml(code, actionText, expiresMinutes);

  if (!from) {
    throw new Error("Thiếu cấu hình MAIL_FROM trong môi trường");
  }

  if (provider === "brevo") {
    const apiKey = process.env.BREVO_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("Thiếu cấu hình BREVO_API_KEY trong môi trường");
    }

    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        sender: { email: from },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(
        `Gửi email qua Brevo thất bại (${res.status}): ${errText}`,
      );
    }
    return;
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Thiếu cấu hình RESEND_API_KEY trong môi trường");
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Gửi email qua Resend thất bại (${res.status}): ${errText}`,
    );
  }
};
