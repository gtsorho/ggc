// Sends SMS to many people efficiently, and records each message and its
// delivery status (sms_batch / sms_message) for the Message Reports page.
//
// Identical texts go out together, up to BATCH numbers per request. The same
// text never goes to the same number twice in one call. People without a
// valid phone are recorded as skipped.
const db = require('../models')
const { renderTemplate } = require('./messageTemplate')
const { sendSms, toInternational, isValidNumber } = require('./sms')

const BATCH = 100

// New batch for one send action. source: manual | scheduled | tithe | birthday | event | followup | retry
function createBatch(source, label, createdBy = null) {
    return db.sms_batch.create({ source, label: String(label || '').slice(0, 150) || null, created_by: createdBy })
}

// Arkesel answers { status, data: [{ recipient, id }, ...] }: map number -> message id
function providerIds(response, chunkIntl) {
    const list = response && Array.isArray(response.data) ? response.data : []
    const byNumber = {}
    list.forEach((item, i) => {
        if (!item || typeof item !== 'object') return
        const id = item.id || item.sms_id || item.message_id
        if (!id) return
        const number = item.recipient || item.phone || item.number || (list.length === chunkIntl.length ? chunkIntl[i] : null)
        if (number) byNumber[String(number).replace(/\D/g, '')] = String(id)
    })
    return byNumber
}

// entries: [{ member?, name?, phone, text }]. Returns counts plus the first errors.
async function sendTexts(entries, { batch = null } = {}) {
    const counts = { recipients: entries.length, sent: 0, failed: 0, skipped: 0 }
    const errors = new Set()
    const groups = new Map() // text -> [{ phone, intl, row }]
    const seen = new Set()

    const record = async (entry, status, error) => {
        if (!batch) return null
        try {
            return await db.sms_message.create({
                smsBatchId: batch.id,
                memberId: entry.member ? entry.member.id : (entry.memberId || null),
                name: entry.name || (entry.member && entry.member.name) || null,
                phone: entry.phone || null,
                text: entry.text,
                status,
                error: error ? String(error).slice(0, 300) : null,
                status_at: status === 'pending' ? null : new Date()
            })
        } catch (e) {
            console.error('Could not record SMS:', e.message)
            return null
        }
    }

    for (const entry of entries) {
        const name = entry.name || (entry.member && entry.member.name) || 'someone'
        const intl = toInternational(entry.phone)
        if (!entry.phone || !isValidNumber(intl)) {
            const why = entry.phone ? `Invalid phone number (${entry.phone})` : 'No phone number'
            counts.skipped++
            errors.add(`${why} for ${name}`)
            await record(entry, 'skipped', why)
            continue
        }
        const key = `${intl}\n${entry.text}`
        if (seen.has(key)) {
            counts.skipped++
            await record(entry, 'skipped', 'Same message to the same number already in this send')
            continue
        }
        seen.add(key)
        const row = await record(entry, 'pending')
        if (!groups.has(entry.text)) groups.set(entry.text, [])
        groups.get(entry.text).push({ phone: entry.phone, intl, row })
    }

    for (const [text, list] of groups) {
        for (let i = 0; i < list.length; i += BATCH) {
            const chunk = list.slice(i, i + BATCH)
            try {
                const response = await sendSms(chunk.map(c => c.phone), text)
                const ids = providerIds(response, chunk.map(c => c.intl))
                counts.sent += chunk.length
                for (const c of chunk) {
                    if (c.row) await c.row.update({ status: 'sent', provider_id: ids[c.intl] || null, status_at: new Date() })
                }
            } catch (error) {
                const message = String((error && error.message) || error)
                counts.failed += chunk.length
                errors.add(message)
                for (const c of chunk) {
                    if (c.row) await c.row.update({ status: 'failed', error: message.slice(0, 300), status_at: new Date() })
                }
            }
        }
    }
    if (batch) await batch.update({ finished_at: new Date() }).catch(() => {})
    const error = errors.size ? [...errors].slice(0, 5).join(' · ').slice(0, 500) : null
    return { ...counts, error }
}

// items: [{ member, extra }]: the body is personalised for each member
function sendToMembers(items, body, options = {}) {
    const entries = items.map(({ member, extra }) => ({
        member,
        name: member && member.name,
        phone: member && member.phone,
        text: renderTemplate(body, member || {}, extra || {})
    }))
    return sendTexts(entries, options)
}

module.exports = { sendToMembers, sendTexts, createBatch }
