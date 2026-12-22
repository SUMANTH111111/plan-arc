// Clean extra leading, trailing, and repeated spaces (keeps original casing).
export function collapseSpaces(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}
