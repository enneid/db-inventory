import { defineConfig } from '@lingui/cli'

export default defineConfig({
  sourceLocale: 'en',
  locales: ['en', 'pl'],
  catalogs: [{ path: 'web/locales/{locale}', include: ['web'], exclude: ['web/tests/**'] }],
})
