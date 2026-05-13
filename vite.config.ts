import fs from 'fs';
import type { IncomingMessage, ServerResponse } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

import react from '@vitejs/plugin-react';
import type { ViteDevServer } from 'vite';
import { defineConfig } from 'vite';
import svgr from 'vite-plugin-svgr';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
    return {
        base: './',
        server: {
            cors: true,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
                'Access-Control-Allow-Headers': 'X-Requested-With, content-type, Authorization',
                'Content-Security-Policy':
                    "default-src 'self'; script-src 'self' 'unsafe-inline'; connect-src 'self';style-src 'self' 'unsafe-inline';",
            },
        },
        plugins: [
            svgr(),
            react(),
            {
                name: 'serve-config-from-root',
                apply: 'serve',
                configureServer(server: ViteDevServer) {
                    server.middlewares.use(
                        (req: IncomingMessage, res: ServerResponse, next: () => void) => {
                            if (req.url === '/config.json') {
                                const configPath = path.resolve(__dirname, 'config.json');
                                if (fs.existsSync(configPath)) {
                                    res.setHeader('Content-Type', 'application/json');
                                    res.setHeader('Access-Control-Allow-Origin', '*');
                                    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
                                    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
                                    res.end(fs.readFileSync(configPath, 'utf-8'));
                                    return;
                                }
                            }
                            next();
                        },
                    );
                },
            },
        ],
        build: {
            sourcemap: true,
            cssCodeSplit: true,
            rollupOptions: {
                output: {
                    sourcemapIgnoreList: () => false,
                },
            },
        },
        css: {
            devSourcemap: true,
            preprocessorOptions: {
                scss: {},
            },
        },
    };
});
