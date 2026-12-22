import crypto from "crypto";
import bcrypt from "bcryptjs";

const HASH_PREFIX = "sha256-bcrypt:";
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 100;
export const REGISTRATION_PASSWORD_MIN_LENGTH = 8;
export const REGISTRATION_PASSWORD_MAX_LENGTH = 10;
const REGISTRATION_SPECIAL_CHARACTERS = "!@#$%^&*()-_=+[]{};:'\",.<>/?\\|`~";

const digestPassword = (password: string): string =>
  crypto.createHash("sha256").update(password, "utf8").digest("hex");

export const validatePassword = (
  password: string,
  label = "Mật khẩu",
): void => {
  if (typeof password !== "string" || password.length < PASSWORD_MIN_LENGTH) {
    throw Object.assign(
      new Error(`${label} phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự`),
      { code: "INVALID_AUTH_INPUT" },
    );
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    throw Object.assign(
      new Error(
        `${label} không được vượt quá ${PASSWORD_MAX_LENGTH} ký tự`,
      ),
      { code: "INVALID_AUTH_INPUT" },
    );
  }
};

export const validateRegistrationPassword = (password: string): void => {
  const hasUppercase = typeof password === "string" && /[A-Z]/.test(password);
  const hasSpecialCharacter =
    typeof password === "string" &&
    [...REGISTRATION_SPECIAL_CHARACTERS].some((character) =>
      password.includes(character),
    );

  if (
    typeof password !== "string" ||
    password.length < REGISTRATION_PASSWORD_MIN_LENGTH ||
    password.length > REGISTRATION_PASSWORD_MAX_LENGTH ||
    !hasUppercase ||
    !hasSpecialCharacter
  ) {
    throw Object.assign(
      new Error(
        `Mật khẩu phải có từ ${REGISTRATION_PASSWORD_MIN_LENGTH} đến ${REGISTRATION_PASSWORD_MAX_LENGTH} ký tự, gồm ít nhất 1 chữ hoa và 1 ký tự đặc biệt.`,
      ),
      { code: "INVALID_AUTH_INPUT" },
    );
  }
};

export const hashPassword = async (password: string): Promise<string> =>
  `${HASH_PREFIX}${await bcrypt.hash(digestPassword(password), 10)}`;

export const verifyPassword = async (
  password: string,
  storedHash: string,
): Promise<boolean> => {
  if (storedHash.startsWith(HASH_PREFIX)) {
    return bcrypt.compare(
      digestPassword(password),
      storedHash.slice(HASH_PREFIX.length),
    );
  }

  return bcrypt.compare(password, storedHash);
};
