const axios = require('axios')
const crypto = require('crypto')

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

// Secret part of the delivery-report URL, so only Arkesel (who gets the URL
// with each message) can post reports. SMS_CALLBACK_TOKEN, or derived from JWT_SECRET.
function callbackToken() {
    if (process.env.SMS_CALLBACK_TOKEN) return process.env.SMS_CALLBACK_TOKEN
    return crypto.createHash('sha256').update(`${process.env.JWT_SECRET || ''}:sms-callback`).digest('hex').slice(0, 32)
}

// Where Arkesel sends delivery reports; needs PUBLIC_URL (the site's address)
function callbackUrl() {
    const base = String(process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '')
    return base ? `${base}/api/sms/callback/${callbackToken()}` : null
}

// Arkesel status codes -> what went wrong and what to do.
// V2 answers with HTTP status codes; V1 codes are kept in case a V1-style code appears.
const V2_ERRORS = {
    401: 'Authentication failed: check ARKESEL_API_KEY',
    402: 'Insufficient SMS balance: top up the Arkesel account',
    403: 'Inactive gateway: the Arkesel account or sender route is not active, contact Arkesel',
    422: 'Rejected by Arkesel (validation error)',
    500: 'Arkesel internal error: try again later'
}
const V1_ERRORS = {
    100: 'Bad gateway request',
    101: 'Wrong action',
    102: 'Authentication failed: check ARKESEL_API_KEY',
    103: 'Invalid phone number',
    104: 'Phone coverage not active for this number',
    105: 'Insufficient SMS balance: top up the Arkesel account',
    106: 'Invalid sender ID: check SMS_SENDER_ID is approved on Arkesel',
    109: 'Invalid schedule time',
    111: 'Message contains a spam word and is waiting for Arkesel approval'
}

// Arkesel's own wording, including the first field error of a 422
function providerDetail(body) {
    if (!body || typeof body !== 'object') return typeof body === 'string' ? body.slice(0, 200) : ''
    let detail = body.message || body.error || ''
    const errors = body.errors || body.data
    if (errors && typeof errors === 'object' && !Array.isArray(errors)) {
        const first = Object.values(errors)[0]
        const text = Array.isArray(first) ? first[0] : first
        if (typeof text === 'string' && !detail.includes(text)) detail = detail ? `${detail}: ${text}` : text
    }
    return String(detail)
}

function describeFailure(httpStatus, body) {
    const code = body && typeof body === 'object' ? Number(body.code) : NaN
    const known = V2_ERRORS[httpStatus] || (V1_ERRORS[code] || null)
    const detail = providerDetail(body)
    // Arkesel's wording only adds something for validation errors (which field was wrong)
    if (known && detail && httpStatus === 422) return `${known}: ${detail.replace(/^The given data was invalid\.?:?\s*/i, '') || detail}`
    return known || detail || null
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
        const payload = { sender: process.env.SMS_SENDER_ID, recipients: numbers, message }
        const callback = callbackUrl()
        if (callback) payload.callback_url = callback // delivery reports
        const { data } = await axios.post(ARKESEL_URL, payload, {
            headers: { 'api-key': process.env.ARKESEL_API_KEY },
            timeout: 15000
        })
        // Arkesel can answer 200 with status "error"
        if (data && data.status && String(data.status).toLowerCase() !== 'success') {
            const reason = describeFailure(null, data) || data.status
            throw Object.assign(new Error(`SMS provider: ${reason}`), { status: 502, expose: true })
        }
        return data
    } catch (error) {
        if (error.expose) throw error
        const body = error.response && error.response.data
        const httpStatus = error.response ? error.response.status : null
        const reason = describeFailure(httpStatus, body) || (error.code === 'ECONNABORTED' ? 'Arkesel did not answer in time: try again' : error.message)
        console.error('Arkesel SMS failed:', error.response ? error.response.status : '', body || error.message)
        throw Object.assign(new Error(`SMS provider: ${reason}`), { status: 502, expose: true })
    }
}

module.exports = { sendSms, toInternational, isValidNumber, callbackToken, callbackUrl, describeFailure }
