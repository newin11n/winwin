import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js/max';
import { AuthError } from './auth.mjs';
const names = Object.fromEntries(
  ['th', 'en', 'zh'].map((lang) => [lang, new Intl.DisplayNames([lang], { type: 'region' })]),
);
export const countries = getCountries()
  .map((country) => ({
    country,
    callingCode: '+' + getCountryCallingCode(country),
    name: Object.fromEntries(Object.entries(names).map(([lang, n]) => [lang, n.of(country)])),
  }))
  .sort((a, b) =>
    a.country === 'TH' ? -1 : b.country === 'TH' ? 1 : a.name.en.localeCompare(b.name.en),
  );
export function normalizePhone(value, country = 'TH') {
  if (typeof value !== 'string' || value.length > 40 || !getCountries().includes(country))
    throw new AuthError(400, 'INVALID_PHONE');
  const phone = parsePhoneNumberFromString(value, { defaultCountry: country, extract: false });
  if (!phone || !phone.isValid() || phone.ext || phone.country !== country)
    throw new AuthError(400, 'INVALID_PHONE');
  return phone.number;
}
