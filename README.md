# BTC Signal Lab

Paper-trading research for BTC 1m / 5m / 15m / 1h / 4h / 24h Above-or-Below target
markets (DraftKings-style target card). **Never auto-bets, never logs into
DraftKings, never places trades.** 1-minute BTC direction is near a coin
flip; fees/spread mean break-even is above 50%. Most reads should be SKIP.

## What it does
- Live BTC from **Kraken public OHLC/ticker** (no key). Verified loading
  Dec 28, 2026. Binance public returned 451 geo-blocked from this network,
  so it is not used. CoinGecko cross-check available (CORS `*` verified).
- Timeframe chips: 1m / 5m / 15m / 1h / 4h / 24h. Kraken OHLC intervals
  1/5/15/60/240/1440, with per-timeframe realized-vol/drift lookback
  windows. Candle vol converts to per-minute by ÷√interval and drift by
  ÷interval, then horizon sigma scales as vol/min × √minutes.
- Target math: distance in $ / % / sigma, realized vol, shrunk drift,
  lognormal P(finish Above), model % vs break-even %, edge gate ≥4 pts
  after costs or SKIP.
- Signals: EMA trend, RSI, MACD, VWAP, volume spike — small votes capped
  ±3 pts total, never override price math.
- News/world scan: GDELT headlines + RSS attempts + Alternative.me Fear &
  Greed (CORS verified), lexicon sentiment capped ±1 pt, timestamped and
  source-labelled. Honest empty state if feeds fail — no invented headlines.
  `worker/news-proxy.js` is a free Cloudflare Worker RSS proxy template if
  CORS blocks RSS in the browser.
- Learning loop: paper guesses (localStorage, export/import JSON) auto-grade
  at expiry; calibration buckets, Brier + log loss, hit rate + Brier by
  signal/timeframe (all six horizons, incl. 4h/24h), auto-shrinkage of hot buckets, walk-forward, kill
  switches for losing signals (20+ graded, <45%).
- Guardrails: Quarter Kelly capped 2%, $5 max core / $2 lottery, $10 daily
  paper loss limit, one open guess at a time, no chasing.

## Run locally
Open `docs/index.html` in a browser (or `npx serve docs`). Tests:
`node tests/run-tests.js`

## Publish to GitHub Pages (mickmov3s)
Suggested repo: **mickmov3s/btc-signal-lab**
1. Create repo `btc-signal-lab` (public for free Pages).
2. Upload: `docs/index.html`, `docs/math.js`, `tests/run-tests.js`,
   `worker/news-proxy.js`, `README.md`.
3. Settings → Pages → Deploy from branch `main`, folder `/docs`.
4. Live URL: https://mickmov3s.github.io/btc-signal-lab/
Note: GitHub connector account is Mikeycc7 and pushes to mickmov3s repos
403'd before — upload in browser signed in as mickmov3s. Do not claim
published without checking the live URL.

## Limits
- Kraken price ≠ DraftKings settlement price; paper grading is approximate.
- 4h/24h paper guesses grade when the page is open at/after expiry
  (reopening after expiry grades vs the then-live price, so treat those
  grades as approximate, not settlement-exact).
- Headlines lag price; sentiment is context, not a trigger.
- No edge is proven until the paper log shows Brier < 0.25 and positive
  edge over a real sample (100+ graded). Until then: research only, $0 real.
