const db = require('../models')

// Finance features record everything against the active ledger head.
// A fresh database has none, so fail with a clear message instead of
// crashing on `null.id`.
async function requireActiveLedgerHead() {
    const head = await db.ledger_head.findOne({ where: { active: true } })
    if (!head) {
        const error = new Error('No active ledger. Go to Settings, create a ledger head and set it as active.')
        error.status = 409
        error.expose = true
        throw error
    }
    return head
}

module.exports = { requireActiveLedgerHead }
