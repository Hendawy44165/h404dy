/**
 * next.config.ts
 *
 * Next.js configuration for the storefront. Sets file-tracing root and proxies
 * `/api/*` to the backend origin, requiring `API_BACKEND_ORIGIN` outside
 * development.
 */

import type { NextConfig } from 'next';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Absolute path to the app root, used for output file tracing.
 */
const appRoot = path.dirname(fileURLToPath(import.meta.url));

/**
 * Active Next.js configuration object.
 */
const nextConfig: NextConfig = {
    outputFileTracingRoot: appRoot,
    /**
     * Builds rewrite rules proxying browser API calls to the backend.
     *
     * Uses `API_BACKEND_ORIGIN` or the local backend in development.
     *
     * @returns The `/api/:path*` rewrite mapping.
     * @throws {Error} When no backend origin is configured outside development.
     */
    async rewrites() {
        const configuredOrigin = process.env.API_BACKEND_ORIGIN?.trim();
        const backendOrigin = configuredOrigin || (
            process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8000' : undefined
        );

        if (!backendOrigin) {
            throw new Error(
                'API_BACKEND_ORIGIN must be set when building or running outside development.',
            );
        }

        return [{
            source: '/api/:path*',
            destination: `${backendOrigin.replace(/\/+$/, '')}/api/:path*`,
        }];
    },
};

export default nextConfig;
