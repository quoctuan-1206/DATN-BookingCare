import crypto from "node:crypto";

// Sinh OTP 6 chữ số ngẫu nhiên an toàn mật mã (CSPRNG)
export function generateOTP() {
  return crypto.randomInt(100000, 1000000).toString();
}
