# Tavern Dice Duel

> Welcome, traveler. Pull up a chair and prepare your dice.

**Tavern Dice Duel** is a small, honest dice game on Gno.land: two
players duel head-to-head, or you play solo against the tavern's house
table. The dice are rolled by a commit-reveal protocol, so nobody —
not your opponent, not the house, not us — can bend a roll after the
stakes are down. We are humble in words, serious in code. Built for
the **Gnome Tavern Hackathon** (deadline 18 Dec 2026).

**Try it now (testnet, free):**

- Web app: https://tavern-dice-duel.vercel.app
  (mirror: https://beny25.github.io/tavern-dice-duel)
- Realm v2 on Onyx testnet (`onyx-1`), live since 6 Dec 2026 at
  height 1671072:
  `gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2`
  — [open on gnoweb](https://onyx.testnets.gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2)
- Bankroll: 10,000,000 ugnot (funded at height 1671091). The faucet
  pays 100 GNOT per wallet, so a judge can sit down and play in a
  minute.

## Quick start for judges

1. Open the web app, connect Adena, claim faucet GNOT.
2. **PvP:** open a duel, share the link, your opponent accepts, both
   reveal — higher two-dice sum takes the pot.
3. **Solo:** bet on the house table (Low / Seven / High), then reveal
   your secret after betting closes.
4. **Verify:** every stake, reveal, and payout is on-chain; the realm
   page (`Render`) shows open duels, the fee jar, bankroll, and
   statistics. Run the tests yourself: `cd taverndice-v2 && gno test -v .`
   — 70/70 pass.

Good games need luck. Fair games need rules. Here are ours.

## Modes

### 1. PvP Dice Duel (headline)

Two players duel head-to-head. The dice are derived from **both**
players' committed secrets, so no one can bias a roll after
committing, and anyone can verify the outcome from chain data. Think
of your secret as your arena ticket: you lock its hash on the table
first, and only later show the ticket itself.

1. Challenger calls `OpenDuel(stake, commitment)` sending the stake in
   ugnot. The stake is escrowed at the realm address; payment is
   verified with the `IsUserCall()` + `unsafe.OriginSend()` pair, so
   an intermediate realm or script cannot fake it. The duel stays
   open for a **90-block accept window** (~5 minutes on Onyx) — long
   enough for an opponent to find you, short enough that your stake
   never sits forgotten.
2. Opponent calls `AcceptDuel(id, commitment)` with the matching
   stake before the accept deadline. A 100-block reveal window
   starts.
3. Both call `Reveal(id, secret)`. Each player's roll is a two-dice
   sum (2–12) drawn from both secrets (see the fairness sketch
   below). The second reveal settles: higher sum wins the pot minus
   a 1% tavern fee (kept in a visible on-chain fee jar — even the
   tavern's cut is public); ties refund both stakes.
4. `ClaimTimeout(id)` after the reveal deadline: the revealer wins
   the pot; if neither revealed, both stakes refund. `CancelOpenDuel(id)`
   lets a challenger withdraw an unmatched duel, and if the accept
   window expires with no opponent, **anyone** can call
   `RefundExpiredDuel(id)` to return the challenger's stake in full —
   an unmatched stake is never stranded.

No admin keys, no pause — and that is not a slogan, it is the
function list. PvP cannot be controlled by the owner: no
owner-gated function can open, accept, reveal, settle, cancel, or
refund a duel on a player's behalf, alter its stakes, commitments,
or outcome, or pause the mode (the 1% fee jar has no withdrawal at
all, by design). The only permissionless PvP helpers —
`ClaimTimeout` and `RefundExpiredDuel` — enforce the published
rules exactly as written and pay out to the players, never to the
caller. The owner's authority exists only on the house side of the
room (funding the bankroll, opening rounds, revealing the house
secret — see Functions below). The tavern keeper cannot reach into
your duel, and would not dare try in front of the whole room anyway.

### 2. House table (second mode)

Sometimes the tavern is quiet and no duelist is online. The house
table lets you play solo against the tavern bankroll, on the same
commit-reveal core:

1. The realm owner funds the bankroll (`FundBankroll`) and opens a
   round with `HouseCommit(commitment)` — the house secret hash is
   posted **before** any bet exists. Betting stays open for 50
   blocks.
2. You call `HouseBet(roundID, betType, stake, commitment)` sending
   your stake. Bet types: `0` Low (sum 2–6), `1` Seven, `2` High
   (sum 8–12). Your bet's win profit is reserved against the
   bankroll and capped at a quarter of the unreserved bankroll, so
   the table can always pay what it promises.
3. After betting closes, both sides reveal (`PlayerReveal`,
   `HouseReveal`). The roll is drawn from both secrets plus the
   round and bet ids (same derivation as PvP, house domain). Winners
   are paid immediately.
4. Anti-abort rules: if the house never reveals, `ClaimHouseTimeout`
   pays every revealed bet its **full win payout** automatically —
   the house cannot dodge a losing round by staying silent.
   Unrevealed bets refund. If you withhold your reveal after the
   house reveal, `SettleHouseRound` forfeits your stake: withholding
   can never beat revealing.

Payouts are total returns (stake included), with a transparent,
uniform house edge. No fine print, no "the house always wins" —
just arithmetic on the wall where everyone can read it:

| Bet | Wins on | Probability | Pays | Expected return |
|-----|---------|-------------|------|-----------------|
| Low | 2–6 | 15/36 | 2.3× | 0.958 |
| Seven | 7 | 6/36 | 5.7× | 0.950 |
| High | 8–12 | 15/36 | 2.3× | 0.958 |

House edge ≈ 4.2–5.0%, shown in the realm's `Render()` page along
with the live bankroll, reserved liabilities, and payout statistics.

## Why it's fair (a short, honest explainer)

Trust is good. Verifiable rules are better. Here is the whole trick,
in plain language:

- **Commitments bind both sides.** A commitment is the hex encoding
  of a domain-separated, length-prefixed hash:
  `sha256("taverndice/commit/v2" ‖ uint32be(len(secret)) ‖ secret)`.
  Finding a second secret with the same hash is computationally
  infeasible, so neither side can change its secret after
  committing. Clients compute it with the realm's own
  `CommitOf(secret)` view — never with a bare `sha256sum` of the
  secret, which would not match (a lesson our own Duel #2 taught us
  the hard way; see Deployment).
- **Neither secret alone determines the roll.** Each roll builds a
  domain-separated prefix from length-prefixed fields (both secrets
  plus player, or round/bet ids for the house), then draws two dice
  from a counter-extended SHA-256 stream with **rejection sampling**
  (4-byte chunks accepted only below the largest multiple of 6 in
  2^32), so the dice are exactly unbiased. A party choosing its
  secret cannot predict or steer the outcome without the other's
  secret, and the other side committed before seeing it. This is
  asserted by tests (`TestNeitherSecretAloneDeterminesRoll`,
  `TestHouseRollNeedsBothSecrets`).
- **Aborting never pays.** PvP: non-reveal forfeits to the revealer.
  House: house non-reveal pays revealed bets in full; player
  non-reveal after the house reveal forfeits. Every abort path is
  weakly worse than playing honestly — walking away from the table
  mid-hand is allowed, it just never helps you win.
- **No chain randomness.** Block height is used only for deadlines —
  never as entropy (validators cannot bias outcomes).
- **Escrow is real.** Stakes move with the calls and are held at the
  realm address; the realm banker pays out on settlement. Coin
  conservation is asserted to the ugnot in tests.

## How to play (gnokey)

Prefer the command line? The tavern serves there too:

```sh
REMOTE=https://rpc.onyx.testnets.gno.land:443
CHAINID=onyx-1
REALM=gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2

# A note before you copy-paste: every secret below is an ILLUSTRATIVE
# example, printed here for everyone to read — which makes it a
# terrible secret. Never use an example (or any published) secret in
# a real duel or bet: generate your own, keep it private until your
# reveal, and treat it like the arena ticket it is.
#
# Each player computes their commitment with the realm's own
# CommitOf view (domain-separated, length-prefixed SHA-256 — a plain
# sha256sum of the secret does NOT match). Run the query, then paste
# the hex string it returns into the COMMIT_* variable.

# --- PvP duel: two players, two secrets, two wallets ---
# Challenger and Opponent each sign with their OWN wallet/key
# (yourkey-c vs yourkey-o below — two gnokey keys, or two Adena
# accounts in the web app). One wallet cannot play both sides: the
# realm rejects a self-duel ("cannot duel yourself").
# Challenger: pick a secret, compute your commitment, open a 1 GNOT duel
SECRET_C="challenger example secret - change me"
gnokey query vm/qeval -data "$REALM.CommitOf(\"$SECRET_C\")" -remote $REMOTE
COMMIT_C="paste-the-hex-string-CommitOf-returned-for-SECRET_C"
gnokey maketx call -pkgpath $REALM -func OpenDuel -args 1000000 -args $COMMIT_C \
  -send 1000000ugnot -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-c

# Opponent: pick YOUR OWN secret (never reuse the challenger's),
# compute your commitment, accept with the matching stake.
# DUEL_ID is the id OpenDuel returned / shown on the realm page.
DUEL_ID=1
SECRET_O="opponent example secret - change me too"
gnokey query vm/qeval -data "$REALM.CommitOf(\"$SECRET_O\")" -remote $REMOTE
COMMIT_O="paste-the-hex-string-CommitOf-returned-for-SECRET_O"
gnokey maketx call -pkgpath $REALM -func AcceptDuel -args $DUEL_ID -args $COMMIT_O \
  -send 1000000ugnot -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-o

# Both reveal — each from their own wallet, with their OWN secret
# (second reveal settles)
gnokey maketx call -pkgpath $REALM -func Reveal -args $DUEL_ID -args "$SECRET_C" \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-c
gnokey maketx call -pkgpath $REALM -func Reveal -args $DUEL_ID -args "$SECRET_O" \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-o

# --- House table: one full round, keeper to settlement ---
# Windows (blocks, from the realm constants): betting stays open
# 50 blocks from HouseCommit; reveals then have a further 100
# blocks (reveal deadline = commit height + 150).
#
# 1) Owner (the keeper, yourkey-h): pick the house secret, compute
#    its commitment, and open the round. The commitment is posted
#    BEFORE any bet exists. Same warning as above: generate your
#    own secret and never publish it before the reveal.
SECRET_H="house example secret - change me, keeper"
gnokey query vm/qeval -data "$REALM.CommitOf(\"$SECRET_H\")" -remote $REMOTE
COMMIT_H="paste-the-hex-string-CommitOf-returned-for-SECRET_H"
gnokey maketx call -pkgpath $REALM -func HouseCommit -args $COMMIT_H \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-h
# ROUND_ID is the id HouseCommit returned / shown on the realm page.
gnokey query vm/qrender -data "$REALM:" -remote $REMOTE
ROUND_ID=1

# 2) Player (yourkey-p; the owner cannot bet against the house):
#    bet 1 GNOT on High (betType 2) with your own secret/commitment,
#    while betting is open. BET_ID is the id HouseBet returned.
SECRET_P="player example secret - change me as well"
gnokey query vm/qeval -data "$REALM.CommitOf(\"$SECRET_P\")" -remote $REMOTE
COMMIT_P="paste-the-hex-string-CommitOf-returned-for-SECRET_P"
gnokey maketx call -pkgpath $REALM -func HouseBet -args $ROUND_ID -args 2 \
  -args 1000000 -args $COMMIT_P -send 1000000ugnot \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-p
BET_ID=1

# 3) After betting closes (50 blocks), both sides reveal inside the
#    100-block reveal window. Player first (either order works):
gnokey maketx call -pkgpath $REALM -func PlayerReveal -args $BET_ID -args "$SECRET_P" \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-p
# 4) Owner reveals the house secret (rejected while betting is
#    still open, so no bettor can bet knowing it). This settles
#    every revealed bet immediately; if the player reveals after
#    this instead, their bet settles on their reveal.
gnokey maketx call -pkgpath $REALM -func HouseReveal -args $ROUND_ID -args "$SECRET_H" \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-h

# 5) Settlement tail — only if needed. If every bet already
#    resolved, the round finalized itself on the last settling
#    reveal (maybeFinalizeRound): do NOT run SettleHouseRound,
#    it would simply panic with "round already finalized".
#    Call SettleHouseRound only when bets are still unresolved
#    after the reveal deadline — e.g. a player never revealed
#    while the house did. Anyone may call it then; those
#    unrevealed stakes forfeit to the bankroll.
#    Different path, same spirit: if the HOUSE never revealed,
#    ClaimHouseTimeout (anyone, after the reveal deadline)
#    pays revealed bets their full win and refunds unrevealed
#    stakes instead. Neither path needs the owner.
gnokey maketx call -pkgpath $REALM -func SettleHouseRound -args $ROUND_ID \
  -gas-fee 1000000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-p
```

The realm page (`Render`) shows open duels (with their accept
deadlines), the fee jar, house bankroll, reserved liabilities, the
active round, and lifetime house statistics. The web app
(https://tavern-dice-duel.vercel.app) wraps the same calls in a
browser UI via Adena: a first-visit intro carousel walks you through
the commit-reveal flow in four short steps (Next, Next, Next, PLAY —
the way good games greet you), open duels show an animated
"Searching for opponent…" hourglass with a live accept-window
countdown and a one-tap refund once expired, and every reveal is
checked against the on-chain commitment (`DuelCommitment` /
`BetCommitment`) before broadcasting, so a mistyped secret is caught
locally instead of bricking the reveal. It is also playable directly
from gnoweb + Adena.

## Functions

| Function | Who | Purpose |
|----------|-----|---------|
| `OpenDuel(stake, commitment)` | anyone | Open a PvP duel, escrow stake, start 90-block accept window |
| `AcceptDuel(id, commitment)` | anyone | Match a duel before its accept deadline, escrow stake |
| `Reveal(id, secret)` | duelists | Reveal secret; second reveal settles |
| `ClaimTimeout(id)` | anyone | Resolve a duel after the reveal deadline |
| `CancelOpenDuel(id)` | challenger | Withdraw an unmatched duel |
| `RefundExpiredDuel(id)` | anyone | Refund challenger after the accept window expires unmatched |
| `FundBankroll()` | owner | Add sent ugnot to the house bankroll |
| `WithdrawBankroll(amount)` | owner | Withdraw unreserved bankroll only |
| `HouseCommit(commitment)` | owner | Open a house round (standing commitment) |
| `HouseBet(roundID, betType, stake, commitment)` | anyone but owner | Bet against the house |
| `PlayerReveal(betID, secret)` | bettor | Reveal bet secret |
| `HouseReveal(roundID, secret)` | owner | Reveal house secret, settle revealed bets |
| `SettleHouseRound(roundID)` | anyone | Forfeit unrevealed bets after deadline |
| `ClaimHouseTimeout(roundID)` | anyone | Auto-win/refund if house never reveals |
| `CommitOf(secret)`, `PayoutFor(betType, stake)` | views | Client helpers |
| `DuelCommitment(id, side)`, `BetCommitment(betID)`, `HouseCommitment(roundID)` | views | Stored commitments for pre-reveal secret verification |
| `FeeJar()`, `Bankroll()`, `ReservedLiability()`, `ActiveRound()`, `GetDuel(id)`, `GetRound(id)`, `GetBet(id)`, `Owner()` | views | State queries |

Owner powers are deliberately narrow and live entirely on the house
side: fund the bankroll (`FundBankroll`), withdraw **unreserved**
bankroll only (`WithdrawBankroll` panics if the amount would
underfund open bets), open house rounds (`HouseCommit`), and reveal
the house secret (`HouseReveal`). That is the whole list — exactly
four owner-gated functions. The owner cannot touch PvP pots or the
fee jar (no withdrawal exists for it), cannot withdraw funds
backing open bets, cannot bet against the house, and cannot abort
a losing round (house non-reveal auto-pays revealed bets in full). `InitOwner`
exists only for contexts where `init` runs without a previous realm
(test harnesses); on a normal deploy `init` sets the owner to the
deployer and ownership can never be reassigned. The keeper keeps
the tavern; the rules keep the keeper.

## Tests

`gno test -v .` in `taverndice-v2/` — **70/70 PASS** (48 unit tests +
22 filetests, z0–z21), `gno fmt` clean. Realm v1's suite remains
57/57 (40 + 17) in the repo root:

- PvP: settlement with exact coin conservation, commitment-mismatch
  gate, wrong-stake abort, timeout both directions, cancel refund +
  third-party cancel abort, fairness property.
- House: win payout with conservation (house-reveal-first order),
  loss keeps stake (player-reveal-first order), non-reveal auto-win
  on a would-lose roll, double non-reveal refund, unrevealed
  forfeit after house reveal, bankroll-cap boundary + withdrawal
  respects reserved funds, roll-needs-both-secrets property,
  cap/non-owner/reserved-withdrawal abort filetests.
- Hardening: explicit reveal flags (no empty-secret sentinel) with
  empty-commitment rejection; hard reveal deadlines on both modes
  (reveal at deadline settles, one block later panics, timeout paths
  complement exactly); domain-separated length-prefixed SHA-256
  commitments and rejection-sampled dice (determinism, range, 2d6
  distribution for both PvP and house streams, encoding
  injectivity); a six-ledger accounting invariant checked after
  every transaction of a mixed PvP+house scenario;
  rejected-transaction paths (twelve in v1, more in v2 — late
  accept, early/double expiry refund, …) proven to move no coins,
  ledgers, or entity state.
- Discovery getters: `DuelCount`, paginated `ListDuels` (status
  filter, limit clamped to 50, ascending ids), extended `GetDuel`;
  proven read-only against full ledger and state snapshots.
- Realm v2 additions: accept window set at open (exactly 90 blocks),
  accept at the deadline succeeds, late accept rejected with state
  untouched; third-party expiry refund (refused at the deadline,
  succeeds after, full stake to the challenger, caller gets nothing,
  no fee, double-refund refused); a matched duel is not
  expiry-refundable; cancel-before-expiry preserved; commitment
  getters verified (right secret matches, wrong secret does not,
  both modes; unknown side/bet panics in filetests z20–z21); expiry
  paths checked against the six-ledger invariant and scenario
  closure.

Run locally with the Gno toolchain:

```sh
cd taverndice-v2 && gno test -v .
gno fmt -w .
```

## Deployment

Status: **realm v2 live on Onyx testnet** since 6 Dec 2026 (deploy
height 1671072). Realm:
`gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2` —
[open on gnoweb](https://onyx.testnets.gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2).
Its bankroll was funded with 10,000,000 ugnot (height 1671091).
Realm v1 (`…/taverndice`, deploy height 1646278, 5 Dec 2026) remains
deployed as history with its bankroll untouched; the web app now
points at v2. Frontend: https://tavern-dice-duel.vercel.app (mirror:
https://beny25.github.io/tavern-dice-duel).

Live proof so far (all verifiable on gnoweb — we would rather show
you receipts than adjectives):

- Bankrolls funded with 10 GNOT testnet each (v1 and v2); faucet
  pays 100 GNOT/wallet.
- Duel #1 on v1 (6 Dec): two-wallet PvP duel settled on-chain — VM
  reveal at block 1654878, winner took the 198,000 ugnot pot.
- Duel #2 on v1: a secret/commitment mismatch blocked both reveals;
  the timeout path refunded both stakes in full (`ClaimTimeout`,
  block 1654988) — the abort matrix working as designed. This is
  the failure v2's pre-reveal commitment check prevents. Every
  tavern has a story about the night the rules saved the guests;
  this one is ours, and it is on-chain.
- Realm v2 launch check (6 Dec): Duel #1 opened on v2, its
  `acceptdeadline` confirmed at open+90 in `ListDuels`, then
  cancelled with the stake refunded and the duel settled clean.
- House rounds 1–4 on v1: keeper revealed on time in rounds 2–4; a
  clean bet-and-settle house round is still the next demo milestone
  — stated plainly because it is not done yet.

Next: demo video and DoraHacks submission (target 16–17 Dec).

## Judging criteria mapping

- **Technical (40)** — commit-reveal fairness in two modes on one
  core; real escrow accounting with reserved-liability bankroll
  safety; complete timeout/default/abort matrix including
  accept-window expiry; 70 tests including coin-conservation
  assertions to the ugnot.
- **Appeal (20)** — PvP duels for head-to-head play; house table is
  playable solo in one bet + one reveal, so judges can try it
  immediately; live stats on the realm page; an intro carousel that
  teaches the game before asking for a stake.
- **Creativity (20)** — standing-commitment house rounds with
  auto-win-on-default (the house literally cannot dodge a loss), a
  visible tavern fee jar, a transparent published house edge, and a
  searching-hourglass matchmaking window with permissionless expiry
  refunds.
- **Docs & demo (20)** — this README (rules, fairness explainer,
  payout math, copy-paste play commands) plus a testnet demo duel.

## Layout

```
taverndice-v2/        realm v2 (live): accept window + expiry refund +
                      commitment getters on the v1 core
  taverndice2.gno       realm: PvP duel + house table + Render
  taverndice2_test.gno  unit tests (both modes)
  filetests/            abort-path filetests (z0–z21)
  gnomod.toml           module gno.land/r/<deployer>/taverndice2
taverndice.gno        realm v1 (history, still deployed)
taverndice_test.gno   v1 unit tests
filetests/            v1 abort-path filetests (z0–z16)
gnomod.toml           v1 module declaration
app/                  React frontend (Adena) for realm v2
```

## License

MIT

---

May your commits be valid, your reveals arrive on time, and your dice
roll in your favor. The tavern door is open — the rules are on the
wall, and they apply to the house most of all.
