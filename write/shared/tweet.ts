// A tweet’s address on x.com or twitter.com, with its author’s handle and
// its id
export const tweetAddress =
  /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(\w{1,15})\/status(?:es)?\/(\d+)/i

// A tweet as it goes into a note: its words as Markdown, and who and when
export interface Tweet {
  url: string
  author: string
  handle: string
  // As yyyy-mm-dd
  date: string
  text: string
}
