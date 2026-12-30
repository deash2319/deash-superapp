import { dateKey } from './calendar-day.entity'

/**
 * Singapore's public holidays, from the Ministry of Manpower. They are labels on a day, not events:
 * they never clash, count or fill a summary (ADR-0027). Add each year's when it is announced, and
 * move `HOLIDAYS_UNTIL` on; Settings shows it, so a missing year is noticed.
 * https://www.mom.gov.sg/employment-practices/public-holidays
 */
const PUBLIC_HOLIDAYS: Readonly<Record<string, string>> = {
  '2027-01-01': 'New Year’s Day',
  '2027-02-06': 'Chinese New Year',
  '2027-02-07': 'Chinese New Year',
  '2027-02-08': 'Chinese New Year, in lieu',
  '2027-03-10': 'Hari Raya Puasa',
  '2027-03-26': 'Good Friday',
  '2027-05-01': 'Labour Day',
  '2027-05-17': 'Hari Raya Haji',
  '2027-05-20': 'Vesak Day',
  '2027-08-09': 'National Day',
  '2027-10-28': 'Deepavali',
  '2027-12-25': 'Christmas Day',
}

/** The last month the list covers. */
export const HOLIDAYS_UNTIL = 'Dec 2027'

/** The public holiday on a day, or null. */
export const holidayOn = (day: Date): string | null => PUBLIC_HOLIDAYS[dateKey(day)] ?? null
