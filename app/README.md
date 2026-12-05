# Tavern Dice Duel — Web App

Dark-luxury mini-app for the Tavern Dice Duel realm on Gno Onyx testnet
(`gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice`).

## Run locally

```bash
npm install
npm run dev
```

Chain reads go through `/api/rpc` (a Vite middleware in dev, a Vercel
serverless function in production) which proxies JSON-RPC to the Onyx RPC.
Writes go through the Adena wallet extension (`DoContract` with
`/vm.m_call` messages).

## Deploy (Vercel)

1. Import this repo in Vercel.
2. Set **Root Directory** to `app`.
3. Framework preset: Vite. Build command `npm run build`, output `dist`.
4. Deploy — the `api/rpc.js` function is picked up automatically.

## How secrets work

Duel/bet secrets are generated in the browser (`crypto.getRandomValues`),
stored in `localStorage` keyed by duel/bet id + wallet address, and shown
once in a backup modal (copy/download) before the stake transaction is
sent. Commitments are computed client-side with the realm's v2 hash
(domain-separated, length-prefixed SHA-256) — verified against the
on-chain `CommitOf` getter.
