import axios from 'axios'

// Departments, ministries and cells (names only), from the public /api/groups.
// Cached for the session; call invalidateGroups() after changing them.
let cache = null

const EMPTY = () => ({ department: [], ministry: [], cell: [] })

export function loadGroups(force = false) {
  if (cache && !force) return cache
  const request = axios.get('/api/groups')
    .then(r => ({ ...EMPTY(), ...(r.data || {}) }))
    .catch(err => {
      if (cache === request) cache = null // don't cache failures
      throw err
    })
  cache = request
  return request
}

export function invalidateGroups() {
  cache = null
}

// Options for a select: the loaded names, plus the current value if it isn't
// in the list (legacy data, so it isn't lost on save), plus 'N/A' if wanted.
export function groupOptions(names, current, withNA = false) {
  const list = [...(names || [])]
  const has = v => list.some(n => n.toLowerCase() === String(v).toLowerCase())
  if (current && current !== 'N/A' && !has(current)) list.push(current)
  if (withNA) list.push('N/A')
  return list
}
