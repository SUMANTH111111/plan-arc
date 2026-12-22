// Clean extra leading, trailing, and repeated spaces (keeps original casing).
export function collapseSpaces(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

// Lowercase and collapse extra spaces so search ignores capitals and extra spaces.
export function normalizeForSearch(value) {
  return collapseSpaces(value).toLowerCase();
}
