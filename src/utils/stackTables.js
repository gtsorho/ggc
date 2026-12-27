// Labels table cells so theme.css can show each row as a stacked card on phones.
//
// For every <table> with a <thead> (skip one with class "no-stack") this sets data attributes only.
// Vue rewrites `class` on elements with a :class binding, but leaves unknown data-* attributes alone:
//   table[data-stack]          the table opts into the mobile card layout
//   td[data-label]             header text of the cell's column, shown as the line's label
//   td[data-cell]              title | select | actions | index | full (colspan row)
//   td[data-empty]             no content: hidden in the card
//   th[data-control]           header cell with a control (select-all, bulk delete, merge): kept on phones
//   thead[data-controls]       the header has at least one control, so it shows as a toolbar
// A column becomes the card title if its <th> has data-stack-title; otherwise the first labelled column.
// A <th> with data-stack-label="…" supplies the label when the header itself has no text.

function headerCells(table) {
  const rows = table.tHead ? table.tHead.rows : []
  if (!rows.length) return []
  // Expand colspans so header positions line up with body cells
  const cells = []
  for (const th of rows[rows.length - 1].cells) {
    const span = th.colSpan || 1
    for (let i = 0; i < span; i++) cells.push(th)
  }
  return cells
}

function setAttr(el, name, value) {
  if (value === null || value === undefined || value === false) {
    if (el.hasAttribute(name)) el.removeAttribute(name)
  } else if (el.getAttribute(name) !== String(value)) {
    el.setAttribute(name, value)
  }
}

function labelTable(table) {
  if (table.classList.contains('no-stack') || !table.tHead) {
    setAttr(table, 'data-stack', null)
    return
  }
  const headers = headerCells(table)
  if (!headers.length) return
  setAttr(table, 'data-stack', '')

  // Header: work out labels and which cells hold controls
  const labels = []
  let hasControls = false
  let titleCol = headers.findIndex(th => th.hasAttribute('data-stack-title'))
  headers.forEach((th, i) => {
    // data-stack-label names a column whose header has no text (e.g. an icon-only column)
    const text = th.getAttribute('data-stack-label') || th.textContent.replace(/\s+/g, ' ').trim()
    labels[i] = text
    let control = null
    if (th.querySelector('input[type="checkbox"]')) control = 'select'
    else if (th.querySelector('button, .btn')) control = 'button'
    setAttr(th, 'data-control', control)
    if (control) hasControls = true
    if (titleCol === -1 && text && text !== '#') titleCol = i
  })
  setAttr(table.tHead, 'data-controls', hasControls ? '' : null)

  const isEmpty = td => !td.textContent.trim() && !td.querySelector('img, svg, input, button, select, i, .chip, .badge')

  for (const tbody of table.tBodies) {
    for (const tr of tbody.rows) {
      // If this row's title column is blank, the next labelled column with a value becomes the title
      let rowTitle = titleCol
      {
        let c = 0
        const cells = [...tr.cells].map(td => { const at = c; c += td.colSpan || 1; return { td, at } })
        const designated = cells.find(x => x.at === titleCol)
        if (designated && isEmpty(designated.td)) {
          const next = cells.find(x => x.at > titleCol && labels[x.at] && labels[x.at] !== '#' && !isEmpty(x.td))
          if (next) rowTitle = next.at
        }
      }
      let col = 0
      for (const td of tr.cells) {
        const span = td.colSpan || 1
        const label = labels[col] || ''
        let cell = null
        if (span > 1 && span >= headers.length - 1) cell = 'full'
        else if (label === '#') cell = 'index'
        else if (!label && td.querySelector('input[type="checkbox"]')) cell = 'select'
        else if (!label && td.querySelector('button, .btn, a.btn')) cell = 'actions'
        else if (col === rowTitle) cell = 'title'

        setAttr(td, 'data-label', cell === 'full' ? null : label)
        setAttr(td, 'data-cell', cell)
        setAttr(td, 'data-empty', isEmpty(td) && cell !== 'full' ? '' : null)
        col += span
      }
    }
  }
}

let scheduled = false
function labelAll() {
  scheduled = false
  document.querySelectorAll('table').forEach(labelTable)
}
function schedule() {
  if (scheduled) return
  scheduled = true
  requestAnimationFrame(labelAll)
}

export function startStackTables() {
  if (typeof window === 'undefined' || !('MutationObserver' in window)) return
  // Only DOM structure and text changes matter; our own attribute writes don't retrigger this
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true })
  schedule()
}
