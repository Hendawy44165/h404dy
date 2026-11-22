import type { NextConfig } from 'next';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
    outputFileTracingRoot: appRoot,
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
