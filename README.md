<p align="center">
  <img src="assets/banner.png" alt="Tavern Dice Duel — Roll · Challenge · Win on Gno.land" width="100%">
</p>

# Tavern Dice Duel

> Welcome, traveler. Pull up a chair and prepare your dice.

**Tavern Dice Duel** is a small, honest dice game on Gno.land: two
players duel head-to-head, or you play solo against the tavern's house
table. The dice are rolled by a commit-reveal protocol, so nobody —
not your opponent, not the house, not us — can bend a roll after the
stakes are down. We are humble in words, serious in code. Built for
the **Gnome Tavern Hackathon** (deadline 18 Dec 2026).

**Live on Gno.land mainnet:**

- Web app: https://tavern-dice-duel.vercel.app
  (mirror: https://beny25.github.io/tavern-dice-duel)
- Demo video (mainnet PvP, 59s): https://youtu.be/zkUO8Qx44Pw
  (earlier testnet demo with house win + tx-hash proof:
  https://youtu.be/rahBHf0Tqcc)
- Builder on X: [@alidepok1](https://x.com/alidepok1)
- Realm v3 on **mainnet** (`gnoland-1`):
  `gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice3`
  — [open on gnoweb](https://gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice3).
  **PvP duels are live on mainnet with real GNOT.** The House Table
  is live on testnet only and **coming soon on mainnet**. Honest
  reason: a mainnet house needs a real GNOT bankroll big enough to
  pay every winner plus a reliable keeper guarding the table around
  the clock — and the builder's pockets are currently lighter than
  the dice. The code is ready; the bankroll is still saving up.
- Realm v3 on Onyx testnet (`onyx-1`), deployed at height 1672488:
  same path —
  [open on gnoweb](https://onyx.testnets.gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice3).
  Testnet bankroll: 10,000,000 ugnot (the realm page always shows
  the live figure). The faucet pays 100 testnet GNOT per wallet.
- **Getting GNOT for mainnet:** there is no mainnet faucet. Buy GNOT
  on an exchange that lists it (for example HTX, MEXC, or KuCoin),
  then withdraw it to your Adena wallet address on the Gno.land
  network. Double-check the address — withdrawals cannot be
  reversed. Withdrawing to your own wallet needs no memo or tag;
  a memo is only for deposits into an exchange.
- Lineage, briefly: v1 built the commit-reveal core, v2 added the
  accept-window expiry refund and pre-reveal commitment getters, and
  v3 makes every settled result verifiable in one call (see
  `DuelResult` / `BetResult` below). v1 and v2 stay deployed as
  history; the web app plays on v3.

## Quick start for judges

**No mainnet GNOT? No problem, traveler.** The tavern has a free
practice table. Tap **Testnet** in the header and the whole app —
PvP duels and the House Table — switches to the Onyx testnet realm
instantly, no reload. The **Get GNOT** button becomes a **Faucet**
button: grab free test GNOT (100 per wallet, zero real value, all
the fun), and duel away. Your wallet, your dignity, and your real
balance stay untouched. When you are ready for the real table, tap
**Mainnet** and you are back. The active network is always labelled
in the header, so nobody rolls real GNOT by accident — the tavern
keeper is humble, not sneaky.

1. Open the web app and connect Adena. It lands on **mainnet**
   (real GNOT) by default; need GNOT? The app's **Get GNOT** button
   walks through buying on an exchange and withdrawing to your
   wallet. Or skip the shopping entirely and start on **Testnet**
   with faucet GNOT, as above.
2. **PvP:** open a duel, share the link, your opponent accepts, both
   reveal — higher two-dice sum takes the pot.
3. **Solo:** the house table (Low / Seven / High) is live on
   testnet and coming soon on mainnet.
4. **Verify:** every stake, reveal, and payout is on-chain; the realm
   page (`Render`) shows open duels, the fee jar, bankroll, and
   statistics. After a duel or bet settles, the app shows the real
   dice and a "Verified locally" badge when your browser has
   recomputed them from both revealed secrets — and anyone can check
   the same result with one `DuelResult` / `BetResult` query (see
   "Verify a result yourself" below). Run the tests yourself:
   `cd taverndice-v3 && gno test -v .` — 85/85 pass.

Good games need luck. Fair games need rules. Here are ours.

## Mainnet proof: settled PvP duels

PvP is not just deployed on mainnet — it has settled real duels with
real GNOT, end to end (open → accept → both reveal → payout), on
15 Dec 2026. Every result below is readable in one `DuelResult(id)`
query against the realm above; stake was 100,000 ugnot (0.1 GNOT)
per side in each duel, so the winner payout is 198,000 ugnot
(200,000 pot minus the 1% tavern fee).

| Duel | Challenger dice | Opponent dice | Winner | Payout | Tx proof |
| --- | --- | --- | --- | --- | --- |
| #1 | 4+2 = 6 | 1+3 = 4 | challenger `g1ttq0ldjr6lulrvy5gg96xpfkchjcetztnlnhqh` | 198,000 ugnot | open `j2hVbL9jxjyum3aupoqY4o003StS1e6dqIS/4jCrM2g=`, reveal `wYt5w+oPJpY9NLOIGrvShtzR/HS45ecOiAPKpNggXl8=` |
| #2 | 5+4 = 9 | 1+6 = 7 | challenger `g1954qsvvtdpqlz6zkmg7xzg6s2gn6dqst233sua` | 198,000 ugnot | opponent reveal `PNo/vRh2ynTHOSLJgtnmAr2FBimlPUW6IwC84jOIeow=` |
| #3 | 6+4 = 10 | 4+2 = 6 | challenger `g1954qsvvtdpqlz6zkmg7xzg6s2gn6dqst233sua` | 198,000 ugnot | accept `HtLPuFZkBkuT9csCXPr7zBta4RXMGFMBWMY/NgWzfr0=`, opponent reveal `+K4jGL7ICH1Y81AkBLoY9CCy2KZOmv90IEcTJT/H7d8=` |
| #4 | 4+5 = 9 | 3+5 = 8 | challenger `g1ttq0ldjr6lulrvy5gg96xpfkchjcetztnlnhqh` | 198,000 ugnot | open `yQfj08VRlu3rTQ5QLDriNhXefXYR7h+ex/CYs6a3d94=`, reveal `z76OzwbTApJ0Ml5BIA+p1/ZaeH6Kr7bkALPqJz4RHOI=` |
| #5 | 3+2 = 5 | 3+6 = 9 | opponent `g1ttq0ldjr6lulrvy5gg96xpfkchjcetztnlnhqh` | 198,000 ugnot | accept `rD2qVk8NqHyvH4DNyfwRuNwt86cVP501xld5tUGNCs8=`, reveal `CUrF9+4mUrn+eS1p9k0vvwbSta9fnfClbXIBV8JngfY=` |
| #6 | 4+1 = 5 | 5+5 = 10 | opponent `g1ttq0ldjr6lulrvy5gg96xpfkchjcetztnlnhqh` | 198,000 ugnot | accept `ZBi+ExoZHynag8FA9WdGna1ka4PVYQLLMGizzwL7VPs=`, reveal `0cpcoErqgavYEXbfN6SOl7/jG0c5qmtgDSJjK/Jz71Y=` |
| #7 | 2+3 = 5 | 1+2 = 3 | challenger `g1954qsvvtdpqlz6zkmg7xzg6s2gn6dqst233sua` | 198,000 ugnot | accept `4slXPaeJWnHDgi1zjLHENOjrzJg67h1Mc1wePqwe8EU=`, reveal `1fDdrmF0UCghkbnt2Xh9Ot0jqxCAeQJCvAiamXYo5yA=` |

Duels #8–#12 settled the same way on 15–18 Dec (readable via
`DuelResult(8)` … `DuelResult(12)`): #8 opponent 11 vs 4, #9
challenger 8 vs 3, #10 opponent 12 vs 7, #11 challenger 9 vs 8,
#12 opponent 6 vs 5.

That is **12 mainnet PvP duels settled** so far (checked on-chain
18 Dec 2026), fee jar 24,000 ugnot (12 × 2,000, the transparent 1%
of each pot), plus **18 matched Onyx testnet PvP duels settled**
with the House bankroll at 9.58 GNOT on testnet — the realm pages
always show the live counts. These are own-wallet tests between the
builder and the tavern guard wallet, said plainly.

### Known limitations, said plainly

- **Gas fees follow the chain, not us.** The tavern takes no cut
  of gas fees, so the frontend and the tavern guard both ask the
  chain for its current minimum gas price (`auth/gasprice`) before
  every transaction and pay exactly that (at the current 1 ugnot
  per 1,000 gas and gasWanted 5,000,000, that is 5,000 ugnot =
  0.005 GNOT). Storage
  deposit (~100 ugnot per byte of new realm state) is charged on
  top by the chain and is not part of the gas fee.
- **PvP roll is not bound to the duel ID.** The dice stream mixes
  both secrets and the side (`c`/`o`), not the duel number. That is
  safe as long as every duel uses a fresh secret — which the app and
  the guard always generate — but reusing one secret across duels
  would repeat rolls. Never reuse a secret.
- **The 1% fee jar is locked forever.** There is deliberately no
  withdrawal function for it, not even for the owner: the tavern's
  cut is public, visible, and untouchable. The trade-off is honest:
  fees accumulate on-chain and nobody can ever spend them.
- **Same realm path on both networks.** Mainnet and Onyx testnet run
  the identical realm path, so the frontend now verifies Adena's
  active chainId against the selected network before every
  transaction and blocks the call on a mismatch.

## Latest UI touches

- **Mainnet / Testnet toggle** — the app lands on mainnet (real GNOT),
  and one tap in the header switches every query and transaction to
  the Onyx testnet realm (same path), where the House Table is live
  and a Faucet button replaces Get GNOT: free test GNOT, no real
  value, perfect for a first try. The active network is always
  labelled in the header. Broke but curious? The testnet table
  does not check your pockets at the door.
- **Dice that beg to be tapped** — the demo dice float and idle on
  a spotlighted table, inviting a tap; when they land, golden (and
  violet) sparks fly, the dice glow, and the result number pops.
  The banner sweeps a slow shine, like candlelight doing its best.
  All of it is CSS transform/opacity, light on phones, and every
  new animation politely switches off under
  `prefers-reduced-motion`.
- The demo dice panel hides itself once a wallet is connected, so
  the table stays clean for real play.
- Winning a duel celebrates properly: the dice land and the result
  shows first, then confetti and clapping hands join in. Losing gets
  its own error buzz and shake, a tie its own handshake animation.
  The result panel never auto-closes — you dismiss it yourself.
- **Rematch / New Game** — one tap from the result popup: same-stake
  rematch (a fresh public open duel; the realm does not lock the same
  opponent) or a clean new-duel form.
- **Daily Quests** — play a duel, win a duel, rematch once; progress
  resets at local midnight (UI only, stored locally, no token prize).
- **Tavern music** — built-in WebAudio tavern loop with a volume
  slider (no audio files, no copyright issues).
- **ID / EN** — full Indonesian/English toggle, remembered per visitor.
- **Light on phones** — compressed banner/logo, split JS bundles,
  chain polling pauses on hidden tabs.
- **Duel guard** — an always-on watcher accepts small open mainnet
  duels (≤0.1 GNOT) and reveals automatically, so the tavern is
  rarely empty.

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
   tavern's cut is public); ties refund both stakes. The settled
   result — both dice pairs, sums, winner, and an explicit
   sub-status (`settled`, `tie`, `timeout-c`, `timeout-o`,
   `timeout-none`, `cancelled`) — is then readable in one
   `DuelResult(id)` call, so a timeout refund is never mistaken for
   a tie and nobody has to take the winner announcement on faith.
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
   are paid immediately. Each resolved bet then answers
   `BetResult(betID)` with its sub-status (`win`, `lose`,
   `house-timeout-win`, `refund`, `forfeit`), the dice pair, and the
   payout — the house table keeps the same receipts as the arena.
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
- **Results are checkable, not just announced.** `DuelResult(id)`
  and `BetResult(betID)` return the sub-status, the dice per side,
  the winner or payout, both commitments, and — only after the game
  is fully resolved and that side actually revealed on-chain — the
  revealed secrets (hex-encoded). A secret is never exposed while
  its game is live. With that one line, anyone can recompute
  `CommitOf(secret)` against the commitments and redraw the dice
  from the documented stream: the web app does exactly this in your
  browser and shows a "Verified locally" badge only when both the
  commitments and the dice match. Where no roll ever happened
  (timeouts, cancels, house defaults), the dice fields honestly
  read `-` — the tavern does not invent dice for a game that was
  decided by a clock.

## How to play (gnokey)

Prefer the command line? The tavern serves there too:

```sh
REMOTE=https://rpc.onyx.testnets.gno.land:443
CHAINID=onyx-1
REALM=gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice3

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
  -send 1000000ugnot -gas-fee 5000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-c

# Opponent: pick YOUR OWN secret (never reuse the challenger's),
# compute your commitment, accept with the matching stake.
# DUEL_ID is the id OpenDuel returned / shown on the realm page.
DUEL_ID=1
SECRET_O="opponent example secret - change me too"
gnokey query vm/qeval -data "$REALM.CommitOf(\"$SECRET_O\")" -remote $REMOTE
COMMIT_O="paste-the-hex-string-CommitOf-returned-for-SECRET_O"
gnokey maketx call -pkgpath $REALM -func AcceptDuel -args $DUEL_ID -args $COMMIT_O \
  -send 1000000ugnot -gas-fee 5000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-o

# Both reveal — each from their own wallet, with their OWN secret
# (second reveal settles)
gnokey maketx call -pkgpath $REALM -func Reveal -args $DUEL_ID -args "$SECRET_C" \
  -gas-fee 5000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-c
gnokey maketx call -pkgpath $REALM -func Reveal -args $DUEL_ID -args "$SECRET_O" \
  -gas-fee 5000ugnot -gas-wanted 5000000 \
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
  -gas-fee 5000ugnot -gas-wanted 5000000 \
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
  -gas-fee 5000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-p
BET_ID=1

# 3) After betting closes (50 blocks), both sides reveal inside the
#    100-block reveal window. Player first (either order works):
gnokey maketx call -pkgpath $REALM -func PlayerReveal -args $BET_ID -args "$SECRET_P" \
  -gas-fee 5000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-p
# 4) Owner reveals the house secret (rejected while betting is
#    still open, so no bettor can bet knowing it). This settles
#    every revealed bet immediately; if the player reveals after
#    this instead, their bet settles on their reveal.
gnokey maketx call -pkgpath $REALM -func HouseReveal -args $ROUND_ID -args "$SECRET_H" \
  -gas-fee 5000ugnot -gas-wanted 5000000 \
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
  -gas-fee 5000ugnot -gas-wanted 5000000 \
  -broadcast -chainid $CHAINID -remote $REMOTE yourkey-p

# --- Verify a result yourself (v3) ---
# One query returns the whole settled story: sub-status, dice,
# winner, both commitments, and the revealed secrets (hex of the
# raw secret bytes; "-" while a game is live or a side never
# revealed — a live secret is never handed out).
gnokey query vm/qeval -data "$REALM.DuelResult($DUEL_ID)" -remote $REMOTE
gnokey query vm/qeval -data "$REALM.BetResult($BET_ID)" -remote $REMOTE

# Check a revealed secret against its commitment: copy secretc from
# the DuelResult line, decode the hex back to the secret string,
# then ask the realm for its commitment — the answer must equal
# commitc from the same line. (Web-app secrets are plain hex
# strings, so they decode cleanly; repeat with secreto/commito,
# or secreth/commith and secretp/commitp for a house bet.)
SECRET_C_HEX="paste-secretc-from-DuelResult"
SECRET_C_DECODED=$(python3 -c 'import sys; print(bytes.fromhex(sys.argv[1]).decode())' "$SECRET_C_HEX")
gnokey query vm/qeval -data "$REALM.CommitOf(\"$SECRET_C_DECODED\")" -remote $REMOTE
# CommitOf output == commitc  ->  the secret is the committed one.
# The dice then follow from both secrets via the stream described
# in "Why it's fair" — the web app redraws them locally and shows
# its "Verified locally" badge only when they match DuelResult.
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
locally instead of bricking the reveal. When a duel settles, the app
reads `DuelResult` and shows the real dice faces and sums for both
sides under their correct sub-status label (a timeout is labelled a
timeout, never a tie), then celebrates the moment properly: the
dice spin, land on the exact faces the realm returned — the
animation only ever lands on contract dice, never on invented
numbers — and the room dims for "CONGRATULATIONS — YOU WON!" with
golden light, or settles into a dusty "SORRY, NOT YOUR DAY" with a
BACK TO TAVERN button. Your browser also recomputes the dice and
commitments from both revealed secrets and stamps the result
"Verified locally" only when everything matches. It is also playable
directly from gnoweb + Adena.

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
| `DuelResult(id)`, `BetResult(betID)` | views | Settled-result lines: sub-status, dice per side, winner/payout, post-settlement hex secrets + commitments for one-call verification |
| `FeeJar()`, `Bankroll()`, `ReservedLiability()`, `ActiveRound()`, `GetDuel(id)`, `GetRound(id)`, `GetBet(id)`, `Owner()` | views | State queries |

Owner powers are deliberately narrow and live entirely on the house
side: fund the bankroll (`FundBankroll`), withdraw **unreserved**
bankroll only (`WithdrawBankroll` panics if the amount would
underfund open bets), open house rounds (`HouseCommit`), and reveal
the house secret (`HouseReveal`). That is the whole list — exactly
four owner-gated functions. Realm v3 adds only read-only result
getters to this picture; the owner list did not grow by a single
key. The owner cannot touch PvP pots or the
fee jar (no withdrawal exists for it), cannot withdraw funds
backing open bets, cannot bet against the house, and cannot abort
a losing round (house non-reveal auto-pays revealed bets in full). `InitOwner`
exists only for contexts where `init` runs without a previous realm
(test harnesses); on a normal deploy `init` sets the owner to the
deployer and ownership can never be reassigned. The keeper keeps
the tavern; the rules keep the keeper.

## Tests

`gno test -v .` in `taverndice-v3/` — **85/85 PASS** (57 unit tests +
28 filetests, z0–z27), `gno fmt` clean. Realm v2's suite remains
70/70 (48 + 22) in `taverndice-v2/`, and v1's 57/57 (40 + 17) in
the repo root:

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
- Realm v3 additions: result getters verified end to end —
  `DuelResult` dice recomputed with the same derivation `settle`
  used (`TestRollDiceMatchesRoll`), settled and tie lines carry
  dice that round-trip through `CommitOf` against the stored
  commitments, and the full sub-status matrix (settled / tie /
  timeout-c / timeout-o / timeout-none / cancelled / pending) is
  asserted case by case; `BetResult` covers win, lose,
  house-timeout-win, refund, and forfeit, with `-` dice wherever no
  roll happened. The secret-exposure invariant is tested directly:
  no secret appears before its game resolves and its side revealed
  (a lone revealed secret is never echoed while the game is live),
  both getters are proven read-only against ledger snapshots, and
  unknown ids panic like the other getters (filetests z22–z27).

Run locally with the Gno toolchain:

```sh
cd taverndice-v3 && gno test -v .
gno fmt -w .
```

## Deployment

Status: **realm v3 live on Gno.land mainnet (`gnoland-1`, since
15 Dec 2026) and on Onyx testnet** (testnet deploy height 1672488) —
both deployments stay active, as the hackathon requires. Realm:
`gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice3` —
[open mainnet on gnoweb](https://gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice3),
[open Onyx testnet on gnoweb](https://onyx.testnets.gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice3).
PvP duels settle on mainnet with real GNOT (see "Mainnet proof"
above); the House Table is live on testnet and coming soon on
mainnet. The testnet bankroll stands at 10,000,000 ugnot (funded at
migration and topped up the same day), and the realm pages show the
live figures either way. One honest deployment note: Onyx currently runs
an inert submission mode for `addpkg` — a deployment transaction
parks until the chain operator enables it, so a deploy height marks
when the parked submission was activated, not merely when it was
sent. Realm v2 (`…/taverndice2`, deploy height 1671072, bankroll
10,000,000 ugnot at height 1671091) and realm v1 (`…/taverndice`,
deploy height 1646278, 5 Dec 2026) remain deployed as lineage
history with their bankrolls untouched; the web app now points at
v3. Frontend: https://tavern-dice-duel.vercel.app (mirror:
https://beny25.github.io/tavern-dice-duel).

Live proof so far (all verifiable on gnoweb — we would rather show
you receipts than adjectives):

- Bankrolls funded with 10 GNOT testnet each on v1, v2, and v3
  (v3 funded at migration and topped up to 10,000,000 ugnot the
  same day); faucet pays 100 GNOT/wallet.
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
- Realm v2 duels #3 and #4 (7 Dec): two-wallet duels settled by
  reveals in both directions — Duel #3 to the challenger (settled
  at height 1672281), Duel #4 to the opponent (height 1672358).
  v2 has no result getter, so their dice are not displayed here;
  v3 exists precisely so no future result needs that asterisk.
- House rounds 1–4 on v1: keeper revealed on time in rounds 2–4.
  On v3, round 13 proved the house-timeout protection live (keeper
  missed its reveal; the revealed bet was paid its full 230,000
  ugnot win), and round 14 settled cleanly by dice (Low 1+5=6,
  230,000 ugnot win).

Submitted to DoraHacks 7 Dec 2026 (status: Under Review).

## Judging criteria mapping

- **Technical (40)** — commit-reveal fairness in two modes on one
  core; real escrow accounting with reserved-liability bankroll
  safety; complete timeout/default/abort matrix including
  accept-window expiry; settled results verifiable in one
  `DuelResult` / `BetResult` call and recomputed locally by the
  browser; 85 tests including coin-conservation assertions to the
  ugnot.
- **Appeal (20)** — PvP duels for head-to-head play; house table is
  playable solo in one bet + one reveal, so judges can try it
  immediately; live stats on the realm page; an intro carousel that
  teaches the game before asking for a stake; and a win/lose
  celebration moment — golden light and "CONGRATULATIONS — YOU
  WON!" or a dusty "SORRY, NOT YOUR DAY" — with the dice landing
  only on faces the realm actually rolled.
- **Creativity (20)** — standing-commitment house rounds with
  auto-win-on-default (the house literally cannot dodge a loss), a
  visible tavern fee jar, a transparent published house edge, and a
  searching-hourglass matchmaking window with permissionless expiry
  refunds.
- **Docs & demo (20)** — this README (rules, fairness explainer,
  payout math, copy-paste play commands) plus a testnet demo duel.

## Layout

```
taverndice-v3/        realm v3 (live): verifiable settled results
                      (DuelResult/BetResult) on the v2 core
  taverndice3.gno       realm: PvP duel + house table + Render
  taverndice3_test.gno  unit tests (both modes + result getters)
  filetests/            abort-path filetests (z0–z27)
  gnomod.toml           module gno.land/r/<deployer>/taverndice3
taverndice-v2/        realm v2 (history, still deployed): accept
                      window + expiry refund + commitment getters
  taverndice2.gno       realm v2 source
  taverndice2_test.gno  v2 unit tests
  filetests/            v2 abort-path filetests (z0–z21)
  gnomod.toml           module gno.land/r/<deployer>/taverndice2
taverndice.gno        realm v1 (history, still deployed)
taverndice_test.gno   v1 unit tests
filetests/            v1 abort-path filetests (z0–z16)
gnomod.toml           v1 module declaration
app/                  React frontend (Adena) for realm v3
```

## License

MIT

---

May your commits be valid, your reveals arrive on time, and your dice
roll in your favor. The tavern door is open — the rules are on the
wall, and they apply to the house most of all.
