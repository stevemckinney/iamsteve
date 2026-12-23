import { isTouch } from './keyboard'

// The frosted surface Notes floats its buttons on, over the note as it
// scrolls. Its parent ignores taps, so this takes them back. Some of the note
// shows through, and its top edge catches the light, as its bottom does more
// faintly. Its icons are 24px on a phone, about half the button’s height, as
// iOS has them
export const glass = `${
  isTouch ? '[&_svg]:size-6' : ''
} pointer-events-auto bg-overlay/60 shadow-floating inset-shadow-[0_1px_light-dark(#fffc,#fff3),0_-1px_light-dark(#fff6,#fff1)] backdrop-blur-md`
