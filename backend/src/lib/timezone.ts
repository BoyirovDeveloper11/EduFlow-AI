/** Convert an instant to the UTC timestamp for midnight in a supplied IANA timezone. */
export function startOfDayInTimeZone(now: Date, timeZone: string): Date {
  try {
    const dateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const values = Object.fromEntries(dateParts.map((part) => [part.type, part.value]));
    const year = Number(values.year);
    const month = Number(values.month);
    const day = Number(values.day);
    const utcMidnight = Date.UTC(year, month - 1, day);
    const midnightParts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(utcMidnight));
    const midnightValues = Object.fromEntries(midnightParts.map((part) => [part.type, part.value]));
    const representedUtc = Date.UTC(
      Number(midnightValues.year),
      Number(midnightValues.month) - 1,
      Number(midnightValues.day),
      Number(midnightValues.hour),
      Number(midnightValues.minute),
      Number(midnightValues.second),
    );
    return new Date(utcMidnight - (representedUtc - utcMidnight));
  } catch {
    // Keep dashboard summaries available if a legacy record has an invalid
    // timezone value; UTC is a predictable fallback until the setting is fixed.
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
}
