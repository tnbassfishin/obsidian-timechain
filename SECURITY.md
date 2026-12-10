# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **Obsidian Timechain**, please report it privately using the **"Report a vulnerability"** button on the **Security** tab of this repository. Please do not open a public issue.

## Scope & Privacy

Obsidian Timechain is a read-only, client-side Three.js WebGL2 Bitcoin blockclock. It has no accounts, no logins, no wallet/key storage, no cookies, and no backend server of its own.

What leaves your browser:

- Public Bitcoin block height, fee rate, and BTC/USD (or BTC/USDT fallback) market data is fetched directly from third-party public APIs and WebSockets (`mempool.space`, `api.coinbase.com`, `ws-feed.exchange.coinbase.com`, and `stream.binance.com:9443`).
- All REST fetches use `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`, and the page sets a strict Content Security Policy (`default-src 'none'`, hash-pinned `style-src` with no `'unsafe-inline'`, `img-src 'self'`, `object-src 'none'`) and Subresource Integrity (SRI) on `app.bundle.js`.
- Those third-party services can still see your IP address when your browser connects to them.
- **GitHub Pages HTTP headers note:** GitHub Pages serves static files over HTTPS but does not support custom HTTP response headers (such as `X-Content-Type-Options: nosniff`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, or HTTP CSP `frame-ancestors 'none'`, which browsers ignore inside `<meta>` CSP tags). Because Obsidian Timechain is stateless and read-only (no accounts, cookies, or local storage), anti-framing impact is limited; self-hosters who require HTTP-layer headers can deploy behind Cloudflare Pages or a reverse proxy.

## Build Verification

The committed `app.bundle.js` and `index.html` artifacts are verified on every push, pull request, and weekly schedule by `.github/workflows/verify-build.yml`, which performs a clean `npm ci --ignore-scripts`, runs `npm audit --audit-level=moderate`, rebuilds from `src/main.js`, checks that `index.html` contains no `unsafe-inline` or `unsafe-eval`, and asserts byte-for-byte equality against committed files.
