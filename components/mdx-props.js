/**
 * The components a note can use, with their props, for the insert menu in the
 * writing app (write/). When a component joins the note components in
 * components/mdx.js or components/mdx-note.js, add it here too, and the menu
 * offers it.
 *
 * A prop is text, a choice of options, an icon from public/icon, or a tweet’s
 * address, which fills in the rest from X. What a component holds goes in
 * content: code, text, or a list of another component, as a chat holds its
 * messages.
 */
export const mdxProps = [
  {
    name: 'Icon',
    label: 'Icon',
    inline: true,
    props: [
      { name: 'icon', label: 'Icon', type: 'icon', default: 'folder' },
      {
        name: 'size',
        label: 'Size',
        type: 'choice',
        options: [16, 24],
        default: 24,
      },
      {
        name: 'variant',
        label: 'Variant',
        type: 'choice',
        options: ['default', 'header', 'on-light', 'none'],
        default: 'default',
      },
    ],
  },
  {
    name: 'Chat',
    label: 'Chat',
    props: [{ name: 'title', label: 'Title', type: 'text' }],
    content: {
      type: 'list',
      name: 'ChatMessage',
      label: 'Messages',
      props: [
        {
          name: 'align',
          label: 'From',
          type: 'choice',
          options: [
            { value: 'left', label: 'Them' },
            { value: 'right', label: 'Me' },
            { value: 'ai', label: 'AI' },
          ],
          default: 'left',
        },
      ],
    },
  },
  {
    name: 'CodeFigure',
    label: 'Code',
    props: [
      { name: 'title', label: 'Title', type: 'text' },
      { name: 'language', label: 'Language', type: 'text' },
    ],
    content: { type: 'code' },
  },
  {
    name: 'Tweet',
    label: 'Tweet',
    props: [
      { name: 'url', label: 'Address', type: 'tweet' },
      { name: 'author', label: 'Name', type: 'text' },
      { name: 'handle', label: 'Handle', type: 'text' },
      { name: 'date', label: 'Date', type: 'text' },
    ],
    content: { type: 'text', label: 'Text' },
  },
]
