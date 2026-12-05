export default function manifest() {
  return {
    name: 'iamsteve',
    short_name: 'iamsteve',
    id: '/?source=pwa',
    start_url: '/?source=pwa',
    display: 'standalone',
    theme_color: 'rgb(241 232 228)',
    background_color: 'rgb(241 232 228)',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcuts: [
      {
        name: 'Design',
        short_name: 'Design',
        description: 'View articles about design',
        url: '/category/design?source=pwa',
        icons: [{ src: '/images/app-design.png', sizes: '192x192' }],
      },
      {
        name: 'Code',
        short_name: 'Code',
        description: 'View articles about coding',
        url: '/category/code?source=pwa',
        icons: [{ src: '/images/app-code.png', sizes: '192x192' }],
      },
    ],
  }
}
