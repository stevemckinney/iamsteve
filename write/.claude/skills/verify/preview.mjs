// Serves what’s built, with the dev server’s stand-in for GitHub behind it
export default {
  build: { outDir: 'dist/client' },
  preview: {
    port: 4173,
    proxy: { '/api': { target: 'http://localhost:5173' } },
  },
}
