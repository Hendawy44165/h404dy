/**
 * setup.ts
 *
 * Vitest global test setup. Registers jest-dom matchers and unmounts React
 * trees after each test to prevent cross-test leakage.
 */

import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

/**
 * Cleans up rendered React components after every test case.
 */
afterEach(() => cleanup())
