for (const link of document.querySelectorAll('[data-exit]')) {
  link.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    location.replace(link.href)
  })
}

const search = document.querySelector('#find-story')
if (search) {
  const groups = [...document.querySelectorAll('[data-story-group]')]
  const status = document.querySelector('#search-result')
  const clean = (text) => text.normalize('NFKC').toLocaleLowerCase('th').replace(/\s+/g, '')
  const index = groups.map((group) => [...group.querySelectorAll('[data-story]')].map((row) => ({
    row, text: clean(row.textContent + ' ' + row.dataset.story)
  })))
  search.closest('search').hidden = false
  search.addEventListener('input', () => {
    const query = clean(search.value)
    let hits = 0
    for (const [i, group] of groups.entries()) {
      let visible = false
      for (const { row, text } of index[i]) {
        row.hidden = !!query && !text.includes(query)
        if (!row.hidden) {
          visible = true
          hits++
        }
      }
      group.hidden = !visible
    }
    for (const nav of document.querySelectorAll('[data-group-index]')) nav.hidden = !!query
    status.textContent = query ? hits ? `พบ ${hits} เรื่อง` : 'ยังไม่เจอ ลองคำสั้น ๆ เช่น วันที่ หรือ เอกสาร' : ''
  })
}
