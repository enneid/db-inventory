import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { lingui } from '@lingui/vite-plugin'
// https://vitejs.dev/config/
export default defineConfig({
  // path of the client behind a proxy, e.g. /db-inventory/; available in the code as import.meta.env.BASE_URL
  base: process.env.DBINVENTORY_BASE_PATH || '/',
  // decorators and their metadata (tsyringe) are compiled by Vite according to tsconfig.json
  plugins: [react(), lingui({ macroTransform: true })],
  resolve: { tsconfigPaths: true },
  // the port forwarded by .devcontainer/devcontainer.json
  server: { host: true, port: 15173, strictPort: true },
  test: {
    include: ['web/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['web/test-setup.ts']
  }
})
