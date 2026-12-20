import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 15101, strictPort: true, proxy: { '/api': { target: 'http://127.0.0.1:18101', rewrite: path => path.slice(4) } } },
  test: { include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'] },
})
