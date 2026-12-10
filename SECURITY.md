# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **Obsidian Timechain**, please report it privately using the **"Report a vulnerability"** button on the **Security** tab of this repository. Please do not open a public issue.

## Scope & Privacy

Obsidian Timechain is a read-only, client-side Three.js WebGL2 Bitcoin blockclock. It has no accounts, no logins, no wallet/key storage, no cookies, and no backend server of its own.

What leaves your browser:

- Public Bitcoin block height, fee rate, and BTC/USD (or BTC/USDT fallback) market data is fetched directly from third-party public APIs and WebSockets (`mempool.space`, `api.coinbase.com`, `ws-feed.exchange.coinbase.com`, and `stream.binance.com:9443`).
- All REST fetches use `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`, and the page sets a strict Content Security Policy (`default-src 'none'`) and Subresource Integrity (SRI) on `app.bundle.js`.
- Those third-party services can still see your IP address when your browser connects to them.

## Build Verification

The committed `app.bundle.js` and `index.html` artifacts are verified on every push and pull request by `.github/workflows/verify-build.yml`, which performs a clean `npm ci --ignore-scripts`, runs `npm audit --audit-level=high`, rebuilds from `src/main.js`, and asserts byte-for-byte equality against committed files.
