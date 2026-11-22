import { defineConfig, type UserConfig } from 'vite'
import { fileURLToPath } from 'node:url'

interface VitestUserConfig extends UserConfig {
  test: {
    environment: 'jsdom'
    setupFiles: string[]
  }
}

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
