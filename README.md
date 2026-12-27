# Neon Drift

A free, tap-to-play endless racer on Celo. Dodge traffic, grab coins, climb the high score board, and spend G$ (GoodDollar) in the Garage on cars, score levels, power packs and a season pass.

**Play:** https://endless-nitro-legends.goodbuildit.xyz/ (works in MiniPay or any browser, and you can race without a wallet)

## The game

- Four lanes. Tap the left or right side of the road, or use the arrow keys, to switch lane.
- Traffic, trucks, and cars coming the other way once you have driven far enough.
- Coins and three power ups: Boost, Shield and Magnet.
- Score is (distance + coins) multiplied by your score level and season pass.
- A public high score board. Racing and posting a score are free and need no wallet.

## Garage (paid in G$)

| Car | Price | Top speed | Handling |
| --- | --- | --- | --- |
| Berry Bolt | Free | +0 | 1.00x |
| Night Shift | 150 G$ | +55 | 1.12x |
| Mint Missile | 350 G$ | +100 | 1.20x |
| Sunset Run | 700 G$ | +150 | 1.28x |
| Purple Haze | 1,200 G$ | +210 | 1.36x |
| Crown Jewel | 2,000 G$ | +280 | 1.45x |

- **Score levels:** 60 G$ each, up to level 10. Each level adds 10% to your score.
- **Season pass:** 200 G$ for one 30-day season. Adds 25% to your score.
- **Power pack:** 30 G$. Start one run with all three power ups active.

## How it works

- **App:** React 18 and TypeScript, [viem](https://viem.sh) for the chain, an HTML canvas game loop, and sounds made in the browser (no audio files).
- **Shop contract:** [`contracts/RaceShop.sol`](contracts/RaceShop.sol) (Solidity 0.8, OpenZeppelin). A purchase is one transaction using G$ `transferAndCall`, with an approve-then-buy fallback for wallets that refuse it. Tests are in [`contracts/test`](contracts/test).
- **Deployed:** RaceShop at [`0x6aca26dd9ca9510201268c67bbe4488e3251f355`](https://celoscan.io/address/0x6aca26dd9ca9510201268c67bbe4488e3251f355) on Celo mainnet.
- **Wallets:** MiniPay connects by itself. In a browser, any wallet from the wallet list works.

## Status

Early, and built in the open.

- **Working:** the game, the Garage shop paid in G$, and the free-play high score board.
- **Partly built:** the high score board runs on our own server, which refuses scores a run could not have earned. It cannot yet verify levels or tie names to wallets.
- **Not built yet:** G$ rewards (the shop takes G$ in, and nothing pays players out) and daily or weekly challenges.
- **Planned:** challenges, score verification, G$ rewards, and naira cash-out and top-up through GoodCash.

## Development notes

Neon Drift was started on [GoodBuild](https://goodbuildit.xyz) and is now maintained directly in this repo. It now has its own build (`npm run build`) and a deploy workflow, see [docs/DEPLOY.md](docs/DEPLOY.md). Files in `src/contracts` and `src/lib/goodbuild` come from GoodBuild's tooling, and the high score board is stored through GoodBuild's data service. A standalone local build is not set up yet.
