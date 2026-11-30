import { createIcon } from '@parchment/loupe/icons'

// A bulleted list, drawn as Loupe’s solid 16px icons are, as Loupe has none
// yet. Worth adding to Loupe itself, then this goes
export const ListBullet = createIcon('ListBullet', 'list-bullet', {
  'solid/16': {
    viewBox: '0 0 16 16',
    body: '<g fill="currentColor"><circle cx="2.5" cy="3.5" r="1.5"/><circle cx="2.5" cy="8" r="1.5"/><circle cx="2.5" cy="12.5" r="1.5"/><rect width="9" height="2" x="6" y="2.5" rx="1"/><rect width="9" height="2" x="6" y="7" rx="1"/><rect width="9" height="2" x="6" y="11.5" rx="1"/></g>',
  },
})
