// Strip spaces and dashes, keeping only digits entered by the user.
export function cleanPhoneDigits(value) {
  return String(value || '').replace(/[\s\-()]/g, '');
}

// Validate a 10-digit Indian mobile number (starts with 6, 7, 8, or 9).
export function isValidIndianMobile(value) {
  const digits = cleanPhoneDigits(value);
  return /^[6-9]\d{9}$/.test(digits);
}

// Build a tel: link with +91 country code for dialing on mobile.
export function buildTelLink(phone) {
  const digits = cleanPhoneDigits(phone);
  if (!digits) return '';
  const indianDigits = digits.length === 10 ? `+91${digits}` : digits;
  return `tel:${indianDigits}`;
}

// Build a wa.me link with 91 prefix (wa.me expects digits only, no '+').
export function buildWhatsAppLink(phone) {
  const digits = cleanPhoneDigits(phone);
  if (!digits) return '';
  const indianDigits = digits.length === 10 ? `91${digits}` : digits.replace(/^\+/, '');
  return `https://wa.me/${indianDigits}`;
}
