// Removes invisible ASCII control characters while preserving printable text.
// React handles HTML escaping natively (no dangerouslySetInnerHTML is used).
function stripControlChars(str) {
  let result = '';
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    const isAllowedWhitespace = code === 9 || code === 10 || code === 13;
    const isControl = (code <= 31 && !isAllowedWhitespace) || code === 127;
    if (!isControl) {
      result += str[i];
    }
  }
  return result;
}

export function sanitizeDisplayText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  return stripControlChars(String(value)).trim();
}

export function sanitizeInputText(value, maxLength = 500) {
  if (value === null || value === undefined) return '';
  return stripControlChars(String(value)).trim().slice(0, maxLength);
}
