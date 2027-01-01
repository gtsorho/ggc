// Fills {variables} in an SMS text for one member.
// Keep the variable list in sync with src/utils/messageTemplate.js.
const EMPTY = new Set(['', 'n/a', 'na', 'null', 'undefined'])

function churchName() {
    return process.env.CHURCH_NAME || process.env.VITE_CHURCH_NAME || 'Greater Grace Chapel'
}

const VARIABLES = {
    first_name: m => String(m.name || '').trim().split(/\s+/)[0],
    name: m => m.name,
    phone: m => m.phone,
    ministry: m => m.ministry,
    cell: m => m.cell,
    department: m => m.department,
    portfolio: m => m.portfolio,
    location: m => m.location,
    church: () => churchName(),
}

// Returns the text with known {variables} replaced; unknown ones are left as-is.
// The old [name] tag is treated as {first_name}.
// `extra` adds variables for one kind of message, e.g. { amount: '50.00' }.
function renderTemplate(body, member, extra = {}) {
    return String(body || '')
        .replace(/\[name\]/gi, '{first_name}')
        .replace(/\{([^{}\s]*)\}/g, (match, key) => {
            const k = key.toLowerCase()
            if (Object.prototype.hasOwnProperty.call(extra, k)) return extra[k] == null ? '' : String(extra[k])
            const fn = VARIABLES[k]
            if (!fn) return match
            const value = fn(member || {})
            return value == null || EMPTY.has(String(value).trim().toLowerCase()) ? '' : String(value)
        })
        .replace(/[ \t]{2,}/g, ' ')
}

// {tokens} in the text that aren't known variables
function unknownVariables(body, extraKeys = []) {
    const found = String(body || '').match(/\{[^{}\s]*\}/g) || []
    return [...new Set(found)].filter(t => {
        const k = t.slice(1, -1).toLowerCase()
        return !VARIABLES[k] && !extraKeys.includes(k)
    })
}

module.exports = { renderTemplate, unknownVariables, VARIABLE_KEYS: Object.keys(VARIABLES) }
