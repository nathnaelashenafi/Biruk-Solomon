// Country list and phone number rules. Plain JS: used by the browser form, the Edge Functions and the tests.
// [ISO code, name, dial code, shortest, longest] where the lengths count the digits AFTER the dial code.
// This is a format check (right country code, plausible length). It cannot know if a number is in service.
export const COUNTRIES = [
  ["ET", "Ethiopia", "251", 9, 9], ["ER", "Eritrea", "291", 7, 7], ["DJ", "Djibouti", "253", 8, 8],
  ["SO", "Somalia", "252", 7, 9], ["KE", "Kenya", "254", 9, 9], ["UG", "Uganda", "256", 9, 9],
  ["TZ", "Tanzania", "255", 9, 9], ["RW", "Rwanda", "250", 9, 9], ["SD", "Sudan", "249", 9, 9],
  ["SS", "South Sudan", "211", 9, 9], ["EG", "Egypt", "20", 9, 10], ["NG", "Nigeria", "234", 8, 10],
  ["GH", "Ghana", "233", 9, 9], ["ZA", "South Africa", "27", 9, 9], ["ZM", "Zambia", "260", 9, 9],
  ["ZW", "Zimbabwe", "263", 9, 10], ["MA", "Morocco", "212", 9, 9], ["DZ", "Algeria", "213", 8, 9],
  ["TN", "Tunisia", "216", 8, 8], ["SN", "Senegal", "221", 9, 9], ["CM", "Cameroon", "237", 8, 9],
  ["US", "United States", "1", 10, 10], ["CA", "Canada", "1", 10, 10], ["MX", "Mexico", "52", 10, 10],
  ["BR", "Brazil", "55", 10, 11], ["AR", "Argentina", "54", 10, 11], ["CO", "Colombia", "57", 10, 10],
  ["CL", "Chile", "56", 9, 9], ["GB", "United Kingdom", "44", 9, 10], ["IE", "Ireland", "353", 8, 9],
  ["FR", "France", "33", 9, 9], ["DE", "Germany", "49", 7, 11], ["IT", "Italy", "39", 6, 11],
  ["ES", "Spain", "34", 9, 9], ["PT", "Portugal", "351", 9, 9], ["NL", "Netherlands", "31", 9, 9],
  ["BE", "Belgium", "32", 8, 9], ["CH", "Switzerland", "41", 9, 9], ["AT", "Austria", "43", 7, 13],
  ["SE", "Sweden", "46", 7, 10], ["NO", "Norway", "47", 8, 8], ["DK", "Denmark", "45", 8, 8],
  ["FI", "Finland", "358", 6, 11], ["PL", "Poland", "48", 9, 9], ["GR", "Greece", "30", 10, 10],
  ["UA", "Ukraine", "380", 9, 9], ["RU", "Russia", "7", 10, 10], ["TR", "Turkey", "90", 10, 10],
  ["AE", "United Arab Emirates", "971", 8, 9], ["SA", "Saudi Arabia", "966", 8, 9], ["QA", "Qatar", "974", 8, 8],
  ["KW", "Kuwait", "965", 8, 8], ["BH", "Bahrain", "973", 8, 8], ["OM", "Oman", "968", 8, 8],
  ["JO", "Jordan", "962", 8, 9], ["LB", "Lebanon", "961", 7, 8], ["IL", "Israel", "972", 8, 9],
  ["IN", "India", "91", 10, 10], ["PK", "Pakistan", "92", 9, 10], ["BD", "Bangladesh", "880", 10, 10],
  ["CN", "China", "86", 10, 11], ["JP", "Japan", "81", 9, 10], ["KR", "South Korea", "82", 9, 10],
  ["SG", "Singapore", "65", 8, 8], ["MY", "Malaysia", "60", 9, 10], ["ID", "Indonesia", "62", 8, 12],
  ["PH", "Philippines", "63", 10, 10], ["TH", "Thailand", "66", 8, 9], ["VN", "Vietnam", "84", 9, 10],
  ["AU", "Australia", "61", 9, 9], ["NZ", "New Zealand", "64", 8, 10],
].map(([iso, name, dial, min, max]) => ({ iso, name, dial, min, max }));

export const DEFAULT_COUNTRY = "ET";
export const countryByIso = (iso) => COUNTRIES.find((c) => c.iso === iso) ?? null;

// Regional-indicator letters make a flag emoji (some Windows browsers show the two letters instead).
export const flag = (iso) => String.fromCodePoint(...[...iso].map((ch) => 0x1f1a5 + ch.charCodeAt(0)));

const digits = (s) => String(s ?? "").replace(/\D/g, "");

// Checks the digits for one country. A single leading 0 (how people write local numbers) is dropped.
export function checkNational(country, raw) {
  let d = digits(raw);
  if (d.startsWith("0")) d = d.slice(1);
  const { min, max, name } = country;
  const need = min === max ? `${min} digits` : `${min} to ${max} digits`;
  if (d.length < min || d.length > max) return { error: `${name} numbers have ${need} (without the 0 at the start or the +${country.dial}).` };
  if (/^(\d)\1+$/.test(d)) return { error: "Enter a real phone number." };
  return { value: `+${country.dial}${d}` };
}

// The browser form: country + the number as typed -> "+251911234567", or "" when left empty.
export function buildPhone(iso, number) {
  if (!digits(number)) return "";
  const c = countryByIso(iso) ?? countryByIso(DEFAULT_COUNTRY);
  return `+${c.dial}${digits(number)}`;
}

// "+251911234567" -> { country, national } using the longest matching dial code, or null.
export function splitInternational(value) {
  const d = digits(value);
  for (let n = 3; n >= 1; n--) {
    const matches = COUNTRIES.filter((c) => c.dial === d.slice(0, n));
    if (matches.length) {
      // +1 is shared by US and Canada; the one in the list first wins, the length rules are the same.
      return { country: matches.find((c) => d.length - n >= c.min && d.length - n <= c.max) ?? matches[0], national: d.slice(n) };
    }
  }
  return null;
}

// The server and the form both call this with the combined "+..." string.
export function validatePhone(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return { value: null };
  if (!raw.startsWith("+") || /[^\d\s().+-]/.test(raw)) return { error: "Choose a country and enter a valid phone number." };
  const split = splitInternational(raw);
  if (!split) return { error: "That country code is not supported. Please pick a country from the list." };
  const r = checkNational(split.country, split.national);
  return r.error ? { error: r.error } : { value: r.value };
}
