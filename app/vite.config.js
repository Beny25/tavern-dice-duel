import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE || '/',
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
              const upstream = await fetch('https://rpc.onyx.testnets.gno.land:443', {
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
