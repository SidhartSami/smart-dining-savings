const currency = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', dateStyle: 'short' });
const offerDate = new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeZone: 'UTC' });

export function money(paisa) {
  return `Rs. ${currency.format(paisa / 100)}`;
}

export function today() {
  return dateFormat.format(new Date());
}

export function dateLabel(date) {
  return offerDate.format(new Date(date));
}

export function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function paisa(value) {
  const text = String(value ?? '').trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) return null;
  const [rupees, fraction = ''] = text.split('.');
  const amount = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
  return amount <= 100_000_000 ? amount : null;
}
