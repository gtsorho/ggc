// Fills {variables} in an SMS text for one member.
// Keep in sync with backend/utils/messageTemplate.js (used for automatic SMS).
import { CHURCH } from './map'

const EMPTY = new Set(['', 'n/a', 'na', 'null', 'undefined'])

// Shown as "Insert" buttons in message editors
export const VARIABLES = [
  { key: 'first_name', label: 'First name', example: 'Kwame', value: m => String(m.name || '').trim().split(/\s+/)[0] },
  { key: 'name', label: 'Full name', example: 'Kwame Mensah', value: m => m.name },
  { key: 'phone', label: 'Phone', example: '0244123456', value: m => m.phone },
  { key: 'ministry', label: 'Ministry', example: 'youth', value: m => m.ministry },
  { key: 'cell', label: 'Cell', example: 'glory chapel', value: m => m.cell },
  { key: 'department', label: 'Department', example: 'music', value: m => m.department },
  { key: 'portfolio', label: 'Portfolio', example: 'Elder', value: m => m.portfolio },
  { key: 'location', label: 'Location', example: 'Klagon', value: m => m.location },
  { key: 'church', label: 'Church', example: CHURCH.name, value: () => CHURCH.name },
]

const BY_KEY = Object.fromEntries(VARIABLES.map(v => [v.key, v]))

// Sample member for previews when no real member is selected
export const SAMPLE_MEMBER = {
  name: 'Joyce Owusu', phone: '0244123456', ministry: 'women',
  cell: 'kodesh', department: 'music', portfolio: 'Elder', location: 'Klagon'
}

export function renderTemplate(body, member) {
  return String(body || '')
    .replace(/\[name\]/gi, '{first_name}')
    .replace(/\{([^{}\s]*)\}/g, (match, key) => {
      const v = BY_KEY[key.toLowerCase()]
      if (!v) return match
      const value = v.value(member || {})
      return value == null || EMPTY.has(String(value).trim().toLowerCase()) ? '' : String(value)
    })
    .replace(/[ \t]{2,}/g, ' ')
}

export function unknownVariables(body) {
  const found = String(body || '').match(/\{[^{}\s]*\}/g) || []
  return [...new Set(found)].filter(t => !BY_KEY[t.slice(1, -1).toLowerCase()])
}

// SMS parts for a text: GSM 160/153, Unicode (emoji, accents) 70/67
export function smsParts(text) {
  const len = String(text || '').length
  if (!len) return 0
  const unicode = /[^\x00-\x7F]/.test(text)
  const [single, multi] = unicode ? [70, 67] : [160, 153]
  return len <= single ? 1 : Math.ceil(len / multi)
}
