/**
 * vitest.config.ts
 *
 * Vitest configuration for the web app. Resolves the `@` alias to `src`, runs
 * tests in a jsdom environment and loads the shared test setup file.
 */

import { defineConfig, type UserConfig } from 'vite'
import { fileURLToPath } from 'node:url'

/**
 * Vite config extended with the subset of Vitest test options used here.
 */
interface VitestUserConfig extends UserConfig {
  test: {
    environment: 'jsdom'
    setupFiles: string[]
  }
}

/**
 * Resolved Vitest configuration object.
 */
const config: VitestUserConfig = {
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
}

export default defineConfig(config)
