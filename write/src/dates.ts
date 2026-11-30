const time = new Intl.DateTimeFormat('en-GB', {
  hour: 'numeric',
  minute: '2-digit',
})
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const dayAndYear = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

// As Notes on iOS dates its list: a time today, yesterday, then the day
export function shortDate(value: string | number) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (date.toDateString() === today.toDateString()) return time.format(date)
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return date.getFullYear() === today.getFullYear()
    ? day.format(date)
    : dayAndYear.format(date)
}
