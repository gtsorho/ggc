// Sends a personalised SMS to many members, efficiently and safely.
//
// items: [{ member, extra }]: `extra` adds variables for that message
// (e.g. { amount: '50.00' }). Members without a valid phone are skipped.
// Identical texts are sent together, up to BATCH numbers per request, and
// the same text never goes to the same number twice in one call.
const { renderTemplate } = require('./messageTemplate')
const { sendSms, toInternational, isValidNumber } = require('./sms')

const BATCH = 100

async function sendToMembers(items, body) {
    const counts = { recipients: items.length, sent: 0, failed: 0, skipped: 0 }
    const errors = new Set()
    const groups = new Map() // text -> [phone]
    const seen = new Set()

    for (const { member, extra } of items) {
        const intl = toInternational(member && member.phone)
        if (!member || !member.phone || !isValidNumber(intl)) {
            counts.skipped++
            errors.add(member && member.phone ? `Invalid phone for ${member.name}` : `No phone for ${member ? member.name : 'a member'}`)
            continue
        }
        const text = renderTemplate(body, member, extra || {})
        const key = `${intl}\n${text}`
        if (seen.has(key)) { counts.skipped++; continue }
        seen.add(key)
        if (!groups.has(text)) groups.set(text, [])
        groups.get(text).push(member.phone)
    }

    for (const [text, phones] of groups) {
        for (let i = 0; i < phones.length; i += BATCH) {
            const chunk = phones.slice(i, i + BATCH)
            try {
                await sendSms(chunk, text)
                counts.sent += chunk.length
            } catch (error) {
                counts.failed += chunk.length
                errors.add(String((error && error.message) || error))
            }
        }
    }
    const error = errors.size ? [...errors].slice(0, 5).join(' · ').slice(0, 500) : null
    return { ...counts, error }
}

module.exports = { sendToMembers }
