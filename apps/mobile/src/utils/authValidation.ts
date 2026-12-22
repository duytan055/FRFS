export const EMAIL_MIN_LENGTH = 6;
export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 100;
export const REGISTRATION_PASSWORD_MIN_LENGTH = 8;
export const REGISTRATION_PASSWORD_MAX_LENGTH = 10;

const REGISTRATION_SPECIAL_CHARACTERS = "!@#$%^&*()-_=+[]{};:'\",.<>/?\\|`~";

export function isValidEmail(value: string): boolean {
  const email = value.trim().toLowerCase();
  if (email.length < EMAIL_MIN_LENGTH || email.length > EMAIL_MAX_LENGTH) {
    return false;
  }

  const [localPart, domain] = email.split("@");
  const labels = domain?.split(".") ?? [];
  const pattern =
    /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/i;

  return Boolean(
    pattern.test(email) &&
      localPart.length <= 64 &&
      domain &&
      domain.length <= 253 &&
      labels.every((label) => label.length <= 63),
  );
}

export function getPasswordLengthError(
  password: string,
  label = "Mật khẩu",
): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `${label} phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `${label} không được vượt quá ${PASSWORD_MAX_LENGTH} ký tự.`;
  }
  return null;
}

export function getRegistrationPasswordError(password: string): string | null {
  const hasUppercase = /[A-Z]/.test(password);
  const hasSpecialCharacter = [...REGISTRATION_SPECIAL_CHARACTERS].some(
    (character) => password.includes(character),
  );
  if (
    password.length < REGISTRATION_PASSWORD_MIN_LENGTH ||
    password.length > REGISTRATION_PASSWORD_MAX_LENGTH ||
    !hasUppercase ||
    !hasSpecialCharacter
  ) {
    return `Mật khẩu phải có từ ${REGISTRATION_PASSWORD_MIN_LENGTH} đến ${REGISTRATION_PASSWORD_MAX_LENGTH} ký tự, gồm ít nhất 1 chữ hoa và 1 ký tự đặc biệt.`;
  }
  return null;
}
