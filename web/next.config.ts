import type { NextConfig } from 'next';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
    outputFileTracingRoot: appRoot,
    async rewrites() {
        if (process.env.NODE_ENV !== 'development') return [];
        const backendOrigin = process.env.API_BACKEND_ORIGIN;
        return [{ source: '/api/:path*', destination: `${backendOrigin}/api/:path*` }];
    },
};

export default nextConfig;
