# Tavern Dice Duel

Provably fair dice duels on Gno.land — a PvP commit-reveal duel with real
ugnot escrow, plus a solo-playable house table on the same commit-reveal
core. Built for the **Gnome Tavern Hackathon** (deadline 18 Dec 2026).

Module: `gno.land/r/bandit/taverndice` · Target: Onyx testnet (`onyx-1`) ·
Deployment: **pending** (see [Deployment](#deployment))

## Modes

### 1. PvP Dice Duel (headline)

Two players duel head-to-head. Neither can cheat: the dice are derived
from **both** players' committed secrets, so no one can bias a roll after
committing, and anyone can verify the outcome from chain data.

1. Challenger calls `OpenDuel(stake, commitment)` sending the stake in
   ugnot. The stake is escrowed at the realm address; payment is verified
   with the `IsUserCall()` + `unsafe.OriginSend()` pair, so an
   intermediate realm or script cannot fake it.
2. Opponent calls `AcceptDuel(id, commitment)` with the matching stake.
   A 100-block reveal window starts.
3. Both call `Reveal(id, secret)`. Each player's roll is a two-dice sum
   (2–12) from `sha256(secretC | secretO | player)`. The second reveal
   settles: higher sum wins the pot minus a 1% tavern fee (kept in a
   visible on-chain fee jar); ties refund both stakes.
4. `ClaimTimeout(id)` after the deadline: the revealer wins the pot; if
   neither revealed, both stakes refund. `CancelOpenDuel(id)` lets a
   challenger withdraw an unmatched duel.

No admin keys, no pause — the PvP mode is fully rule-bound.

### 2. House table (second mode)

Play solo against the tavern bankroll — useful on a young chain where a
PvP opponent may not be online. The house is a standing counterparty on
the same commit-reveal core:

1. The realm owner funds the bankroll (`FundBankroll`) and opens a round
   with `HouseCommit(commitment)` — the house secret hash is posted
   **before** any bet exists. Betting stays open for 50 blocks.
2. You call `HouseBet(roundID, betType, stake, commitment)` sending your
   stake. Bet types: `0` Low (sum 2–6), `1` Seven, `2` High (sum 8–12).
   Your bet's win profit is reserved against the bankroll and capped at
   a quarter of the unreserved bankroll, so the table can always pay.
3. After betting closes, both sides reveal (`PlayerReveal`,
   `HouseReveal`). The roll is `sha256(secretH | secretP | round | bet)`.
   Winners are paid immediately.
4. Anti-abort rules: if the house never reveals, `ClaimHouseTimeout`
   pays every revealed bet its **full win payout** automatically (the
   house cannot dodge a losing round); unrevealed bets refund. If you
   withhold your reveal after the house reveal, `SettleHouseRound`
   forfeits your stake — withholding can never beat revealing.

Payouts are total returns (stake included), with a transparent,
uniform house edge:

| Bet | Wins on | Probability | Pays | Expected return |
|-----|---------|-------------|------|-----------------|
| Low | 2–6 | 15/36 | 2.3× | 0.958 |
| Seven | 7 | 6/36 | 5.7× | 0.950 |
| High | 8–12 | 15/36 | 2.3× | 0.958 |

House edge ≈ 4.2–5.0%, shown in the realm's `Render()` page along with
the live bankroll, reserved liabilities, and payout statistics.

## Why it's fair (proof sketch)

- **Commitments bind both sides.** A commitment is `hex(sha256(secret))`.
  Finding a second secret with the same hash is computationally
  infeasible, so neither side can change its secret after committing.
- **Neither secret alone determines the roll.** Every roll hashes both
  secrets (plus player/round/bet tags). A party choosing its secret
  cannot predict or steer the outcome without the other's secret, and
  the other side committed before seeing it. This is asserted by tests
  (`TestNeitherSecretAloneDeterminesRoll`, `TestHouseRollNeedsBothSecrets`).
- **Aborting never pays.** PvP: non-reveal forfeits to the revealer.
  House: house non-reveal pays revealed bets in full; player
  non-reveal after the house reveal forfeits. Every abort path is
  weakly worse than playing honestly.
- **No chain randomness.** Block height is used only for deadlines —
  never as entropy (validators cannot bias outcomes).
- **Escrow is real.** Stakes move with the calls and are held at the
  realm address; the realm banker pays out on settlement. Coin
  conservation is asserted to the ugnot in tests.

## How to play (gnokey)

```sh
REMOTE=https://rpc.onyx.testnets.gno.land:443
CHAINID=onyx-1
REALM=gno.land/r/bandit/taverndice   # final path set at deploy time

# 0. Pick a secret and compute your commitment (hex sha256)
SECRET="correct horse battery staple"
COMMIT=$(printf %s "$SECRET" | sha256sum | cut -d' ' -f1)

# --- PvP duel ---
# Challenger: open a 1 GNOT duel
gnokey maketx call -pkgpath $REALM -func OpenDuel -args 1000000 -args $COMMIT \
  -send 1000000ugnot -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey
# Opponent: accept duel <id> with the same stake
gnokey maketx call -pkgpath $REALM -func AcceptDuel -args <id> -args $COMMIT \
  -send 1000000ugnot -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey
# Both: reveal (second reveal settles)
gnokey maketx call -pkgpath $REALM -func Reveal -args <id> -args "$SECRET" \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey

# --- House table ---
# Check the active round, then bet 1 GNOT on High (betType 2)
gnokey query vm/qrender -data "$REALM:" -remote $REMOTE
gnokey maketx call -pkgpath $REALM -func HouseBet -args <roundID> -args 2 \
  -args 1000000 -args $COMMIT -send 1000000ugnot \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey
# After betting closes, reveal your secret
gnokey maketx call -pkgpath $REALM -func PlayerReveal -args <betID> -args "$SECRET" \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey
```

The realm page (`Render`) shows open duels, the fee jar, house bankroll,
reserved liabilities, the active round, and lifetime house statistics.
It is also playable from the browser via gnoweb + Adena once deployed.

## Functions

| Function | Who | Purpose |
|----------|-----|---------|
| `OpenDuel(stake, commitment)` | anyone | Open a PvP duel, escrow stake |
| `AcceptDuel(id, commitment)` | anyone | Match a duel, escrow stake |
| `Reveal(id, secret)` | duelists | Reveal secret; second reveal settles |
| `ClaimTimeout(id)` | anyone | Resolve a duel after the reveal deadline |
| `CancelOpenDuel(id)` | challenger | Withdraw an unmatched duel |
| `FundBankroll()` | owner | Add sent ugnot to the house bankroll |
| `WithdrawBankroll(amount)` | owner | Withdraw unreserved bankroll only |
| `HouseCommit(commitment)` | owner | Open a house round (standing commitment) |
| `HouseBet(roundID, betType, stake, commitment)` | anyone but owner | Bet against the house |
| `PlayerReveal(betID, secret)` | bettor | Reveal bet secret |
| `HouseReveal(roundID, secret)` | owner | Reveal house secret, settle revealed bets |
| `SettleHouseRound(roundID)` | anyone | Forfeit unrevealed bets after deadline |
| `ClaimHouseTimeout(roundID)` | anyone | Auto-win/refund if house never reveals |
| `CommitOf(secret)`, `PayoutFor(betType, stake)` | views | Client helpers |
| `FeeJar()`, `Bankroll()`, `ReservedLiability()`, `ActiveRound()`, `GetDuel(id)`, `GetRound(id)`, `GetBet(id)`, `Owner()` | views | State queries |

Owner powers are deliberately narrow: fund/withdraw **unreserved**
bankroll and post/reveal house commitments. The owner cannot touch PvP
pots, cannot withdraw funds backing open bets, cannot bet against the
house, and cannot abort a losing round. `InitOwner` exists only for
contexts where `init` runs without a previous realm (test harnesses);
on a normal deploy `init` sets the owner to the deployer and ownership
can never be reassigned.

## Tests

`gno test -v .` — **57/57 PASS** (40 unit tests + 17 filetests), `gno fmt`
clean:

- PvP: settlement with exact coin conservation, commitment-mismatch
  gate, wrong-stake abort, timeout both directions, cancel refund +
  third-party cancel abort, fairness property.
- House: win payout with conservation (house-reveal-first order), loss
  keeps stake (player-reveal-first order), non-reveal auto-win on a
  would-lose roll, double non-reveal refund, unrevealed forfeit after
  house reveal, bankroll-cap boundary + withdrawal respects reserved
  funds, roll-needs-both-secrets property, cap/non-owner/reserved-
  withdrawal abort filetests.
- Hardening: explicit reveal flags (no empty-secret sentinel) with
  empty-commitment rejection; hard reveal deadlines on both modes
  (reveal at deadline settles, one block later panics, timeout paths
  complement exactly); domain-separated length-prefixed SHA-256
  commitments and rejection-sampled dice (determinism, range, 2d6
  distribution for both PvP and house streams, encoding injectivity);
  a six-ledger accounting invariant checked after every transaction
  of a mixed PvP+house scenario; twelve rejected-transaction paths
  proven to move no coins, ledgers, or entity state.
- Discovery getters: `DuelCount`, paginated `ListDuels` (status
  filter, limit clamped to 50, ascending ids), extended `GetDuel`;
  proven read-only against full ledger and state snapshots.

Run locally with the Gno toolchain:

```sh
gno test -v .
gno fmt -w .
```

## Deployment

Status: **not yet deployed** — code complete and fully tested locally;
Onyx deployment is the next step.

Deploy checklist:

1. Claim Onyx test GNOT from the faucet (faucet.gno.land) to the
   deployer key.
2. `gnokey maketx addpkg` the realm (path under the deployer namespace
   on Onyx; realm name avoids the reserved "Gno" prefix).
3. Verify `Owner()` returns the deployer address.
4. `FundBankroll` with test GNOT, `HouseCommit` round 1.
5. Play a real two-wallet PvP duel + house round on testnet as the
   demo proof; record the demo video.

This README will be updated with the live realm path and explorer link
once deployed.

## Judging criteria mapping

- **Technical (40)** — commit-reveal fairness in two modes on one core;
  real escrow accounting with reserved-liability bankroll safety;
  complete timeout/default/abort matrix; 57 tests including
  coin-conservation assertions to the ugnot.
- **Appeal (20)** — PvP duels for head-to-head play; house table is
  playable solo in one bet + one reveal, so judges can try it
  immediately; live stats on the realm page.
- **Creativity (20)** — standing-commitment house rounds with
  auto-win-on-default (the house literally cannot dodge a loss), a
  visible tavern fee jar, and a transparent published house edge.
- **Docs & demo (20)** — this README (rules, fairness proof sketch,
  payout math, copy-paste play commands) plus a testnet demo duel.

## Layout

```
taverndice.gno        realm: PvP duel + house table + Render
taverndice_test.gno   unit tests (both modes)
filetests/            abort-path filetests (z0–z5)
gnomod.toml           module gno.land/r/bandit/taverndice
```

## License

MIT
