/**
 * The components a note can use, with their props, for the insert menu in the
 * writing app (write/). When a component joins the note components in
 * components/mdx.js or components/mdx-note.js, add it here too, and the menu
 * offers it.
 *
 * A prop is text, a choice of options, or an icon from public/icon. What a
 * component holds goes in content: code, or a list of another component, as a
 * chat holds its messages.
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
]
