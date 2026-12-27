// Phone rules for member forms (keep in sync with backend/utils/phone.js,
// which enforces the same rule and stores the normalised number).
//
// Ghana numbers in any common format -> "0244123456" (must start 02x, 03x or 05x).
// Foreign numbers must start with + or 00 -> "+<digits>".
// Returns the normalised number, or null if invalid.
export function normalizePhone(raw) {
  if (raw == null) return null
  const text = String(raw).trim()
  if (!text) return null
  let digits = text.replace(/\D/g, '')
  const international = text.startsWith('+') || digits.startsWith('00')
  if (digits.startsWith('00')) digits = digits.slice(2)

  if (digits.startsWith('233')) digits = '0' + digits.slice(3)
  else if (!international && digits.length === 9) digits = '0' + digits

  if (/^0[235]\d{8}$/.test(digits)) return digits
  if (international && !digits.startsWith('233') && /^\d{8,15}$/.test(digits)) return '+' + digits
  return null
}

// Error text for a phone field, or '' when it's fine.
// required=false allows the field to be left empty.
export function phoneError(raw, required = true) {
  const empty = raw == null || String(raw).trim() === ''
  if (empty) return required ? 'Phone number is required' : ''
  if (normalizePhone(raw)) return ''
  const digits = String(raw).replace(/\D/g, '')
  if (/^0\d*$/.test(digits) && digits.length !== 10) {
    return `Ghana numbers have 10 digits — this has ${digits.length}`
  }
  return 'Enter a valid number, e.g. 0244123456 (use + for foreign numbers)'
}
