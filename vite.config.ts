import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { DEV_CSP, DEV_FS_DENY, PROD_CSP, headersFor } from './src/security/headers.ts'

const root = path.dirname(fileURLToPath(import.meta.url))
const devHeaders = Object.fromEntries(headersFor(DEV_CSP).map((header) => [header.key, header.value]))
const prodHeaders = Object.fromEntries(headersFor(PROD_CSP).map((header) => [header.key, header.value]))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(root, 'src'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 47321,
    strictPort: true,
    headers: devHeaders,
    fs: {
      strict: true,
      deny: DEV_FS_DENY,
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 47321,
    strictPort: true,
    headers: prodHeaders,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    testTimeout: 60_000,
    fileParallelism: false,
  },
})
