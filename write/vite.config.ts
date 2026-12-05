import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // The dev server talks to a stand-in for GitHub, never the real repo
    cloudflare({
      config: command === 'serve' ? { vars: { MOCK: 'true' } } : {},
    }),
  ],
  resolve: {
    // The site’s files the app shares, such as lib/content-schemas.mjs, take
    // zod from here, as the site’s own install isn’t needed to build this
    dedupe: ['zod'],
  },
  server: {
    // The site’s notes, components and icons sit outside this folder
    fs: { allow: ['..'] },
  },
  build: {
    rolldownOptions: {
      // MDX’s compiler marks its files with empty directives, which bundling
      // drops as it should
      onwarn(warning, warn) {
        if (warning.code !== 'MODULE_LEVEL_DIRECTIVE') warn(warning)
      },
    },
  },
}))
