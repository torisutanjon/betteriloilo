export const day = (at: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date(at));

const php = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
export const peso = (centavos: number): string => php.format(centavos / 100);
