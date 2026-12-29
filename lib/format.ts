export const day = (at: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date(at));

const php = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
export const peso = (centavos: number): string => php.format(centavos / 100);

const short = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  notation: 'compact',
  maximumFractionDigits: 1,
});
export const pesoShort = (centavos: number): string => short.format(centavos / 100);

// NOAH's yellow, orange and red for hazard levels 1, 2 and 3.
export const HAZARD_COLOURS = ['#ffd400', '#f57c00', '#c62828'];
