const axios = require('axios')

const ARKESEL_URL = 'https://sms.arkesel.com/api/v2/sms/send'

// Arkesel wants international format without "+": 0244123456 -> 233244123456
function toInternational(phone) {
    let digits = String(phone || '').replace(/\D/g, '')
    if (digits.startsWith('00')) digits = digits.slice(2)
    if (digits.startsWith('233')) return digits
    if (digits.startsWith('0')) return '233' + digits.slice(1)
    if (digits.length === 9) return '233' + digits
    return digits
}

// Ghana numbers must be 233 + 9 digits; other countries 11–15 digits
function isValidNumber(intl) {
    if (intl.startsWith('233')) return /^233\d{9}$/.test(intl)
    return /^\d{11,15}$/.test(intl)
}

// Sends one SMS to one or more numbers. Throws an Error whose message is
// Arkesel's own explanation (bad key, no balance, unapproved sender ID, ...).
async function sendSms(recipients, message) {
    if (!process.env.ARKESEL_API_KEY) {
        throw Object.assign(new Error('SMS is not configured: ARKESEL_API_KEY is missing in .env'), { status: 500, expose: true })
    }
    const all = [].concat(recipients).filter(Boolean)
    const numbers = []
    const invalid = []
    for (const raw of all) {
        const intl = toInternational(raw)
        if (isValidNumber(intl)) numbers.push(intl)
        else invalid.push(raw)
    }
    if (invalid.length) console.warn('Skipping invalid phone numbers:', invalid.join(', '))
    if (!numbers.length) {
        const shown = invalid.length ? `: ${invalid.join(', ')}` : ''
        throw Object.assign(
            new Error(`Invalid phone number${shown}. Ghana numbers have 10 digits, e.g. 0244123456 — fix it on the member's profile.`),
            { status: 400, expose: true }
        )
    }

    try {
        const { data } = await axios.post(ARKESEL_URL, {
            sender: process.env.SMS_SENDER_ID,
            recipients: numbers,
            message
        }, {
            headers: { 'api-key': process.env.ARKESEL_API_KEY },
            timeout: 15000
        })
        // Arkesel can answer 200 with status "error"
        if (data && data.status && String(data.status).toLowerCase() !== 'success') {
            throw Object.assign(new Error(`SMS provider: ${data.message || data.status}`), { status: 502, expose: true })
        }
        return data
    } catch (error) {
        if (error.expose) throw error
        const body = error.response && error.response.data
        const reason = (body && (body.message || body.error)) || error.message
        console.error('Arkesel SMS failed:', error.response ? error.response.status : '', body || error.message)
        throw Object.assign(new Error(`SMS provider: ${reason}`), { status: 502, expose: true })
    }
}

module.exports = { sendSms, toInternational, isValidNumber }
