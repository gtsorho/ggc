const Joi = require('joi')

// Phone rules shared by every member form (keep in sync with src/utils/phone.js).
//
// Ghana numbers are accepted in any common format and stored as 10 digits:
//   "024 412 3456", "+233 24 412 3456", "233244123456", "244123456" -> "0244123456"
// Valid Ghana numbers start 02x, 03x or 05x (mobile and fixed lines).
// Foreign numbers must start with + or 00 and are stored as "+<digits>".
//
// Returns the normalised number, or null if it isn't valid.
function normalizePhone(raw) {
    if (raw == null) return null
    const text = String(raw).trim()
    if (!text) return null
    let digits = text.replace(/\D/g, '')
    const international = text.startsWith('+') || digits.startsWith('00')
    if (digits.startsWith('00')) digits = digits.slice(2)

    // Ghana
    if (digits.startsWith('233')) digits = '0' + digits.slice(3)
    else if (!international && digits.length === 9) digits = '0' + digits

    if (/^0[235]\d{8}$/.test(digits)) return digits

    // Other countries (must be written with + or 00)
    if (international && !digits.startsWith('233') && /^\d{8,15}$/.test(digits)) return '+' + digits

    return null
}

const PHONE_MESSAGE = 'must be a valid phone number (10 digits, e.g. 0244123456)'

// Joi rule that validates AND converts to the stored format.
// Use the validated `value`, not req.body, to save the normalised number.
function joiPhone() {
    return Joi.string().trim().custom((value, helpers) => {
        const normalized = normalizePhone(value)
        if (!normalized) return helpers.message(`{{#label}} ${PHONE_MESSAGE}`)
        return normalized
    })
}

module.exports = { normalizePhone, joiPhone, PHONE_MESSAGE }
