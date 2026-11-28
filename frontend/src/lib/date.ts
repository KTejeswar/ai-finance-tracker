/**
 * Converts a YYYY-MM-DD date-picker value to noon UTC ISO string
 * so the calendar date never shifts across positive or negative timezones.
 */
export function toNoonUtcIso(dateStr: string): string {
  if (!dateStr) return new Date().toISOString();
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return `${dateStr}T12:00:00.000Z`;
  }
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

/**
 * Extracts YYYY-MM-DD safely from an ISO timestamp or date string.
 */
export function toDateInputValue(isoOrDate?: string): string {
  if (!isoOrDate) return new Date().toISOString().split('T')[0];
  const match = isoOrDate.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const d = new Date(isoOrDate);
  return Number.isNaN(d.getTime())
    ? new Date().toISOString().split('T')[0]
    : d.toISOString().split('T')[0];
}

/**
 * Formats an ISO date string in en-IN without timezone day-shifting.
 */
export function formatDisplayDate(isoOrDate: string): string {
  const datePart = toDateInputValue(isoOrDate);
  const [y, m, day] = datePart.split('-').map(Number);
  const localNoon = new Date(y, m - 1, day, 12, 0, 0);
  return localNoon.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
