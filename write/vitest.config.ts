import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { dedupe: ['zod'] },
  test: { include: ['**/*.test.ts'], exclude: ['node_modules/**'] },
})
