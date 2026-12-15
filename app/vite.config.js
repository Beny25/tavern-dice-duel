import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  build: {
    target: 'es2020',
    modulePreload: { polyfill: false },
    rollupOptions: {
      output: {
        // React in its own long-lived chunk: app updates then only
        // re-download the small app chunk, vendor stays cached.
        manualChunks: (id) => (id.includes('node_modules/react') ? 'vendor' : undefined),
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'rpc-proxy',
      configureServer(server) {
        server.middlewares.use('/api/rpc', (req, res) => {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', async () => {
            try {
              const rpcUrl = req.url.includes('network=testnet')
                ? 'https://rpc.onyx.testnets.gno.land:443'
                : 'https://rpc.gno.land:443';
              const upstream = await fetch(rpcUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
              });
              const text = await upstream.text();
              res.statusCode = upstream.status;
              res.setHeader('Content-Type', 'application/json');
              res.end(text);
            } catch (e) {
              res.statusCode = 502;
              res.end(JSON.stringify({ error: String(e) }));
            }
          });
        });
      },
    },
  ],
})
