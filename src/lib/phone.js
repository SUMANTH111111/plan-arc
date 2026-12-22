// Strip spaces and dashes, keeping only digits entered by the user.
export function cleanPhoneDigits(value) {
  return String(value || '').replace(/[\s\-()]/g, '');
}

// Validate a 10-digit Indian mobile number (starts with 6, 7, 8, or 9).
export function isValidIndianMobile(value) {
  const digits = cleanPhoneDigits(value);
  return /^[6-9]\d{9}$/.test(digits);
}
