// Vercel serverless proxy: forwards JSON-RPC to the selected network's
// RPC endpoint (mainnet by default, Onyx testnet with ?network=testnet)
// so the browser never hits CORS limits.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }
  try {
    const rpcUrl =
      req.query && req.query.network === 'testnet'
        ? 'https://rpc.onyx.testnets.gno.land:443'
        : 'https://rpc.gno.land:443';
    const upstream = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', 'application/json');
    res.send(text);
  } catch (e) {
    res.status(502).json({ error: `RPC proxy failed: ${e.message}` });
  }
}
