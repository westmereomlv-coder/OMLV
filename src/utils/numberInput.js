/**
 * Sanitizes numeric input string so clearing the input leaves '' instead of snapping back to 0,
 * and typing after a leading '0' replaces the zero immediately (e.g. "09" -> "9", while keeping "0.5" intact).
 */
export const sanitizeNumericInput = (rawValue) => {
  if (rawValue === '' || rawValue === null || rawValue === undefined) return '';
  const str = String(rawValue);
  if (/^0\d/.test(str)) {
    return str.replace(/^0+(?=\d)/, '');
  }
  return str;
};

/**
 * Safely parses numeric state value at submit/calculation time.
 */
export const toNumber = (value, fallback = 0) => {
  if (value === '' || value === null || value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

