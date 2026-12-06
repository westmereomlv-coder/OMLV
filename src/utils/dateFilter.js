/**
 * Utility for parsing and filtering dates across tables in OMLV software
 */

export const normalizeDate = (dateVal) => {
  if (dateVal === null || dateVal === undefined || dateVal === '') return null;

  // If Date object
  if (dateVal instanceof Date && !isNaN(dateVal.getTime())) {
    const y = dateVal.getFullYear();
    const m = String(dateVal.getMonth() + 1).padStart(2, '0');
    const d = String(dateVal.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // If number timestamp
  if (typeof dateVal === 'number' && !isNaN(dateVal)) {
    const dObj = new Date(dateVal);
    if (!isNaN(dObj.getTime())) {
      const y = dObj.getFullYear();
      const m = String(dObj.getMonth() + 1).padStart(2, '0');
      const d = String(dObj.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  if (typeof dateVal !== 'string') return null;
  const s = dateVal.trim();
  if (!s) return null;

  // Format 1: Starts with YYYY-MM-DD (e.g. 2026-10-24, 2026-10-24T11:00:00.000Z, 2026-10-25 08:35 AM)
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
  }

  // Format 2: DD-MM-YYYY or DD/MM/YYYY (e.g. 09-11-2026, 24/10/2026)
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    return `${year}-${month}-${day}`;
  }

  // Format 3: DD-Mon-YYYY (e.g. 18-Sep-2026 14:22, 18-Sep-2026, 24-Oct-2026)
  const dMonY = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3,9})[-/ ](\d{4})/);
  if (dMonY) {
    const day = dMonY[1].padStart(2, '0');
    const monStr = dMonY[2].toLowerCase().slice(0, 3);
    const year = dMonY[3];
    const monthMap = {
      jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
      jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
    };
    if (monthMap[monStr]) {
      return `${year}-${monthMap[monStr]}-${day}`;
    }
  }

  // Fallback: Date.parse
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return null;
};

/**
 * Filter condition matching user request:
 * - Only From selected: from date to end (rowDate >= fromDate)
 * - Only To selected: start to that to (rowDate <= toDate)
 * - Both selected: between from and to (rowDate >= fromDate && rowDate <= toDate)
 * - Neither selected: true (no filter)
 */
export const isDateInRange = (rowDateVal, fromDate, toDate) => {
  if (!fromDate && !toDate) return true;
  const rowDate = normalizeDate(rowDateVal);
  if (!rowDate) return true; // Keep row if date can't be resolved

  if (fromDate && !toDate) {
    return rowDate >= fromDate;
  }
  if (!fromDate && toDate) {
    return rowDate <= toDate;
  }
  if (fromDate && toDate) {
    return rowDate >= fromDate && rowDate <= toDate;
  }
  return true;
};

