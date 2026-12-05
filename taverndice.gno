// Tavern Dice Duel — provably fair dice duels with real ugnot escrow.
//
// Headline mode: PvP commit-reveal duel (v1, 5 Dec 2026). Second mode:
// house table on the same commit-reveal core (5 Dec 2026, Beny's pick A).
//
// Fairness: dice derive from BOTH sides' committed secrets; chain height
// is used only for deadlines, never as randomness. Escrow is real testnet
// ugnot held at the realm address: stakes arrive with the opening/accepting
// calls, payouts are made by the realm banker on settlement, timeout, or
// refund. The PvP mode has no admin keys and no pause. The house mode adds
// exactly one privileged role — the realm owner (deployer), who funds the
// house bankroll and posts the house commitment; the owner cannot touch
// PvP pots, cannot withdraw bankroll that backs open bets, and cannot
// abort a losing house round (non-reveal pays every revealed bet in full).
// The 1% PvP tavern fee stays in the realm balance as a visible fee jar
// (accounted in FeeJar()); there is no fee withdrawal by design.
package taverndice

import (
	"chain"
	"chain/banker"
	"chain/runtime"
	"chain/runtime/unsafe"
	"crypto/sha256"
	"encoding/hex"
	"strconv"
)

type Status int

const (
	StatusOpen    Status = iota // challenger committed + staked, waiting for opponent
	StatusMatched               // both committed + staked, reveal window running
	StatusSettled               // pot paid or stakes refunded
)

type Duel struct {
	ID         int
	Challenger address
	Opponent   address
	Stake      int64 // ugnot, matched by both sides
	CommitC    string
	CommitO    string
	SecretC    string
	SecretO    string
	Deadline   int64 // chain height by which both must reveal
	Status     Status
	Winner     address
}

var (
	duels  = map[int]*Duel{}
	nextID = 1
	feeJar int64 // accumulated 1% tavern fees, in ugnot, held at the realm address
)

const revealWindow = 100 // blocks

// requireStakePayment verifies that this call actually escrowed `stake`
// ugnot at the realm address. The IsUserCall guard and the OriginSend
// amount check are a pair and must stay together: OriginSend() reports the
// coins attached to the original transaction, which only guarantees receipt
// by this realm when the caller is a pure EOA (maketx call). An intermediate
// realm or a maketx-run script could consume the envelope first and leave
// OriginSend() describing a phantom payment.
func requireStakePayment(cur realm, stake int64) {
	if !cur.Previous().IsUserCall() {
		panic("stake must be paid directly by an EOA (maketx call)")
	}
	sent := unsafe.OriginSend()
	if int64(sent.AmountOf("ugnot")) != stake || len(sent) != 1 {
		panic("wrong stake amount: send exactly the duel stake in ugnot")
	}
}

// commit returns the hex-encoded sha256 of a secret. Hex keeps
// commitments passable as plain string arguments through gnokey,
// Adena, and gnoweb without binary-encoding surprises.
func commit(secret string) string {
	h := sha256.Sum256([]byte(secret))
	return hex.EncodeToString(h[:])
}

// CommitOf exposes the commitment function so clients/tests can match it.
func CommitOf(secret string) string { return commit(secret) }

// OpenDuel escrows the challenger's stake (sent with the call) and records
// their secret commitment. Returns the duel id.
func OpenDuel(cur realm, stake int64, commitment string) int {
	if stake <= 0 {
		panic("stake must be positive")
	}
	requireStakePayment(cur, stake)
	me := cur.Previous().Address()
	id := nextID
	nextID++
	duels[id] = &Duel{
		ID: id, Challenger: me, Stake: stake, CommitC: commitment,
		Deadline: runtime.ChainHeight() + revealWindow, Status: StatusOpen,
	}
	return id
}

// AcceptDuel escrows the opponent's matching stake and starts the reveal
// window.
func AcceptDuel(cur realm, id int, commitment string) {
	d := mustDuel(id)
	if d.Status != StatusOpen {
		panic("duel not open")
	}
	me := cur.Previous().Address()
	if me == d.Challenger {
		panic("cannot duel yourself")
	}
	requireStakePayment(cur, d.Stake)
	d.Opponent = me
	d.CommitO = commitment
	d.Deadline = runtime.ChainHeight() + revealWindow
	d.Status = StatusMatched
}

// CancelOpenDuel lets the challenger withdraw an unmatched duel and reclaim
// the escrowed stake.
func CancelOpenDuel(cur realm, id int) {
	d := mustDuel(id)
	if d.Status != StatusOpen {
		panic("duel not open")
	}
	if cur.Previous().Address() != d.Challenger {
		panic("only the challenger can cancel an open duel")
	}
	d.Status = StatusSettled
	sendUgnot(cur, d.Challenger, d.Stake)
}

// Reveal records a duelist's secret after checking it against their
// commitment. The second reveal settles the duel. Knowing the secret is
// the credential; settlement always pays the duelist addresses, so who
// relays a reveal cannot redirect the pot.
func Reveal(cur realm, id int, secret string) {
	me := cur.Previous().Address()
	d := mustDuel(id)
	if d.Status != StatusMatched {
		panic("duel not in reveal phase")
	}
	switch me {
	case d.Challenger:
		if commit(secret) != d.CommitC {
			panic("secret does not match commitment")
		}
		d.SecretC = secret
	case d.Opponent:
		if commit(secret) != d.CommitO {
			panic("secret does not match commitment")
		}
		d.SecretO = secret
	default:
		panic("not a duelist")
	}
	if d.SecretC != "" && d.SecretO != "" {
		settle(cur, d)
	}
}

// ClaimTimeout resolves a matched duel after the reveal deadline: the
// revealer wins the pot; if neither revealed, both stakes refund. Anyone
// may call it — payouts go to the duelist addresses regardless.
func ClaimTimeout(cur realm, id int) {
	d := mustDuel(id)
	if d.Status != StatusMatched {
		panic("duel not in reveal phase")
	}
	if runtime.ChainHeight() <= d.Deadline {
		panic("reveal window still open")
	}
	switch {
	case d.SecretC != "" && d.SecretO == "":
		payPot(cur, d, d.Challenger)
	case d.SecretO != "" && d.SecretC == "":
		payPot(cur, d, d.Opponent)
	default:
		d.Status = StatusSettled
		sendUgnot(cur, d.Challenger, d.Stake)
		sendUgnot(cur, d.Opponent, d.Stake)
	}
}

func settle(cur realm, d *Duel) {
	c := roll(d.SecretC, d.SecretO, "c")
	o := roll(d.SecretC, d.SecretO, "o")
	switch {
	case c > o:
		payPot(cur, d, d.Challenger)
	case o > c:
		payPot(cur, d, d.Opponent)
	default:
		d.Status = StatusSettled
		sendUgnot(cur, d.Challenger, d.Stake)
		sendUgnot(cur, d.Opponent, d.Stake)
	}
}

// roll returns a two-dice sum (2..12) derived from both secrets and the
// player tag, so neither secret alone determines either roll.
func roll(secretC, secretO, who string) int {
	h := sha256.Sum256([]byte(secretC + "|" + secretO + "|" + who))
	return 2 + int(h[0])%6 + int(h[1])%6
}

func payPot(cur realm, d *Duel, winner address) {
	pot := 2 * d.Stake
	fee := pot / 100 // 1% tavern fee, retained in the realm balance
	feeJar += fee
	d.Winner = winner
	d.Status = StatusSettled
	sendUgnot(cur, winner, pot-fee)
}

func sendUgnot(cur realm, to address, amount int64) {
	if amount <= 0 {
		return
	}
	banker.NewBanker(banker.BankerTypeRealmSend, cur).
		SendCoins(cur.Address(), to, chain.Coins{{"ugnot", amount}})
}

func mustDuel(id int) *Duel {
	d, ok := duels[id]
	if !ok {
		panic("no such duel")
	}
	return d
}

// FeeJar returns the accumulated tavern fees in ugnot.
func FeeJar() int64 { return feeJar }

// ---- House table (second mode, same commit-reveal core) ----
//
// The house is a standing counterparty. For each round the owner
// pre-commits sha256(secret_h) before any bet exists; players then bet
// against that commitment with their own secret commitments. The roll
// derives from both secrets plus the round/bet ids, so neither side can
// bias it: the house committed before seeing player secrets, and players
// cannot compute the roll without the house secret. Aborting is useless
// for both sides — a house that never reveals pays every revealed bet
// its full win payout, and a player who withholds a reveal after the
// house reveal forfeits the stake, which is never better than revealing.
//
// Payouts are total returns (stake included): Low/High pay 2.3x, Seven
// pays 5.7x. With two-dice probabilities 15/36, 6/36, 15/36 that is a
// uniform, transparent house edge of about 4.2%, shown in Render().
// Every open bet reserves its win profit against the bankroll, and a
// single bet's profit liability is capped at a quarter of the
// unreserved bankroll, so the table can always pay.

type BetType int

const (
	BetLow   BetType = iota // two-dice sum 2..6
	BetSeven                // two-dice sum 7
	BetHigh                 // two-dice sum 8..12
)

const (
	houseBetWindow    = 50  // blocks a round accepts bets
	houseRevealWindow = 100 // blocks after betting closes for reveals
	minHouseStake     = 100 // ugnot
)

type HouseRound struct {
	ID             int
	HouseCommit    string
	HouseSecret    string
	BetDeadline    int64 // chain height by which bets must be placed
	RevealDeadline int64 // chain height by which both sides must reveal
	Finalized      bool
	Defaulted      bool // house never revealed; auto-win path taken
}

type Wager struct {
	ID       int
	RoundID  int
	Player   address
	BetType  BetType
	Stake    int64 // ugnot, escrowed at the realm address
	Commit   string
	Secret   string
	Roll     int // two-dice sum, 0 until settled by roll
	Resolved bool
	Won      bool
	Payout   int64 // total paid to the player (0 on loss/forfeit, stake on refund)
}

var (
	owner    address // deployer; set once in init
	bankroll int64   // house equity in ugnot, held at the realm address
	reserved int64   // sum of win-profit liabilities of unresolved bets

	rounds        = map[int]*HouseRound{}
	bets          = map[int]*Wager{}
	nextRoundID   = 1
	nextBetID     = 1
	activeRoundID = 0 // 0 = no round accepting bets or awaiting settlement

	houseRoundsPlayed int
	houseBetsPlaced   int
	houseBetsWon      int
	housePaidOut      int64 // total paid to winning players, ugnot
)

func init(cur realm) {
	owner = cur.Previous().Address()
}

// Owner returns the realm owner (deployer): the only address that may
// fund or withdraw the house bankroll and post house commitments.
func Owner() address { return owner }

// InitOwner claims ownership when init ran without a previous realm
// (test harnesses, genesis contexts). On a normal deploy init already
// sets the owner to the deployer, so this can never reassign it; the
// deploy checklist still verifies Owner() right after deployment.
func InitOwner(cur realm) {
	if len(owner) != 0 {
		panic("owner already defined")
	}
	owner = cur.Previous().Address()
}

func requireOwner(cur realm) {
	if cur.Previous().Address() != owner {
		panic("only the realm owner can do that")
	}
}

// houseProfit returns the profit part of a winning payout (the amount
// the bankroll must cover beyond returning the stake).
func houseProfit(betType BetType, stake int64) int64 {
	if betType == BetSeven {
		return stake * 47 / 10 // 5.7x total return
	}
	return stake * 13 / 10 // 2.3x total return
}

// PayoutFor returns the total return (stake + profit) for a winning bet.
func PayoutFor(betType int, stake int64) int64 {
	return stake + houseProfit(BetType(betType), stake)
}

func betWins(betType BetType, roll int) bool {
	switch betType {
	case BetLow:
		return roll <= 6
	case BetSeven:
		return roll == 7
	default: // BetHigh
		return roll >= 8
	}
}

// houseRoll returns the two-dice sum for a bet, derived from both
// secrets and the round/bet ids so a reused secret pair still rolls
// independently per bet.
func houseRoll(secretH, secretP string, roundID, betID int) int {
	h := sha256.Sum256([]byte(secretH + "|" + secretP + "|" +
		strconv.Itoa(roundID) + "|" + strconv.Itoa(betID)))
	return 2 + int(h[0])%6 + int(h[1])%6
}

// FundBankroll adds the ugnot sent with the call to the house bankroll.
// Owner only; the amount is read from the transaction envelope under
// the same IsUserCall guard as stake payments.
func FundBankroll(cur realm) int64 {
	requireOwner(cur)
	if !cur.Previous().IsUserCall() {
		panic("funding must be paid directly by an EOA (maketx call)")
	}
	sent := unsafe.OriginSend()
	amount := int64(sent.AmountOf("ugnot"))
	if amount <= 0 || len(sent) != 1 {
		panic("send a positive amount of ugnot")
	}
	bankroll += amount
	return bankroll
}

// WithdrawBankroll returns unreserved bankroll to the owner. Funds
// backing open bets (reserved) can never be withdrawn.
func WithdrawBankroll(cur realm, amount int64) {
	requireOwner(cur)
	if amount <= 0 {
		panic("amount must be positive")
	}
	if amount > bankroll-reserved {
		panic("withdrawal would underfund open bets")
	}
	bankroll -= amount
	sendUgnot(cur, owner, amount)
}

// HouseCommit opens a house round with the house's secret commitment.
// One round is active at a time; the next round opens only after the
// previous one is finalized.
func HouseCommit(cur realm, commitment string) int {
	requireOwner(cur)
	if activeRoundID != 0 {
		panic("a house round is already active")
	}
	if commitment == "" {
		panic("empty house commitment")
	}
	h := runtime.ChainHeight()
	id := nextRoundID
	nextRoundID++
	rounds[id] = &HouseRound{
		ID:             id,
		HouseCommit:    commitment,
		BetDeadline:    h + houseBetWindow,
		RevealDeadline: h + houseBetWindow + houseRevealWindow,
	}
	activeRoundID = id
	return id
}

// HouseBet escrows the player's stake (sent with the call) and records
// their secret commitment against the round's standing house
// commitment. The bet's win profit is reserved against the bankroll
// and capped at a quarter of the unreserved bankroll.
func HouseBet(cur realm, roundID int, betType int, stake int64, commitment string) int {
	r := mustRound(roundID)
	if r.Finalized || r.HouseSecret != "" || runtime.ChainHeight() > r.BetDeadline {
		panic("betting is closed for this round")
	}
	if betType < 0 || betType > 2 {
		panic("unknown bet type")
	}
	if stake < minHouseStake {
		panic("stake below house minimum")
	}
	me := cur.Previous().Address()
	if me == owner {
		panic("the house cannot bet against itself")
	}
	if !cur.Previous().IsUserCall() {
		panic("stake must be paid directly by an EOA (maketx call)")
	}
	sent := unsafe.OriginSend()
	if int64(sent.AmountOf("ugnot")) != stake || len(sent) != 1 {
		panic("wrong stake amount: send exactly the bet stake in ugnot")
	}
	liability := houseProfit(BetType(betType), stake)
	if liability*4 > bankroll-reserved {
		panic("bet exceeds the bankroll cap")
	}
	reserved += liability
	id := nextBetID
	nextBetID++
	bets[id] = &Wager{
		ID: id, RoundID: roundID, Player: me,
		BetType: BetType(betType), Stake: stake, Commit: commitment,
	}
	houseBetsPlaced++
	return id
}

// PlayerReveal records the bettor's secret after checking it against
// their commitment. If the house has already revealed, the bet settles
// immediately.
func PlayerReveal(cur realm, betID int, secret string) {
	b := mustBet(betID)
	if b.Resolved {
		panic("bet already resolved")
	}
	if b.Secret != "" {
		panic("secret already revealed")
	}
	if cur.Previous().Address() != b.Player {
		panic("only the bettor can reveal")
	}
	r := mustRound(b.RoundID)
	if runtime.ChainHeight() > r.RevealDeadline {
		panic("reveal window closed")
	}
	if commit(secret) != b.Commit {
		panic("secret does not match commitment")
	}
	b.Secret = secret
	if r.HouseSecret != "" {
		settleBet(cur, r, b)
		maybeFinalizeRound(r)
	}
}

// HouseReveal reveals the house secret for a round (betting must be
// closed first, so no bettor can bet with knowledge of the secret) and
// settles every revealed bet.
func HouseReveal(cur realm, roundID int, secret string) {
	requireOwner(cur)
	r := mustRound(roundID)
	if r.Finalized {
		panic("round already finalized")
	}
	if r.HouseSecret != "" {
		panic("house secret already revealed")
	}
	if runtime.ChainHeight() <= r.BetDeadline {
		panic("betting still open")
	}
	if commit(secret) != r.HouseCommit {
		panic("secret does not match commitment")
	}
	r.HouseSecret = secret
	for _, b := range bets {
		if b.RoundID == roundID && !b.Resolved && b.Secret != "" {
			settleBet(cur, r, b)
		}
	}
	maybeFinalizeRound(r)
}

// SettleHouseRound finalizes a round after the house reveal and the
// reveal deadline: bets whose players never revealed forfeit their
// stake to the bankroll. Anyone may call it.
func SettleHouseRound(cur realm, roundID int) {
	r := mustRound(roundID)
	if r.Finalized {
		panic("round already finalized")
	}
	if r.HouseSecret == "" {
		panic("house has not revealed")
	}
	if runtime.ChainHeight() <= r.RevealDeadline {
		panic("reveal window still open")
	}
	for _, b := range bets {
		if b.RoundID == roundID && !b.Resolved {
			reserved -= houseProfit(b.BetType, b.Stake)
			bankroll += b.Stake
			b.Resolved = true
		}
	}
	finalizeRound(r)
}

// ClaimHouseTimeout resolves a round whose house never revealed:
// revealed bets win automatically at full payout (the house cannot
// abort a losing round), unrevealed bets refund their stake. Anyone
// may call it; payouts go to the bettor addresses regardless.
func ClaimHouseTimeout(cur realm, roundID int) {
	r := mustRound(roundID)
	if r.Finalized {
		panic("round already finalized")
	}
	if r.HouseSecret != "" {
		panic("house already revealed")
	}
	if runtime.ChainHeight() <= r.RevealDeadline {
		panic("reveal window still open")
	}
	for _, b := range bets {
		if b.RoundID != roundID || b.Resolved {
			continue
		}
		liability := houseProfit(b.BetType, b.Stake)
		reserved -= liability
		b.Resolved = true
		if b.Secret != "" {
			b.Won = true
			b.Payout = b.Stake + liability
			bankroll -= liability
			houseBetsWon++
			housePaidOut += b.Payout
			sendUgnot(cur, b.Player, b.Payout)
		} else {
			b.Payout = b.Stake
			sendUgnot(cur, b.Player, b.Stake)
		}
	}
	r.Defaulted = true
	finalizeRound(r)
}

func settleBet(cur realm, r *HouseRound, b *Wager) {
	b.Roll = houseRoll(r.HouseSecret, b.Secret, r.ID, b.ID)
	liability := houseProfit(b.BetType, b.Stake)
	reserved -= liability
	b.Resolved = true
	if betWins(b.BetType, b.Roll) {
		b.Won = true
		b.Payout = b.Stake + liability
		bankroll -= liability
		houseBetsWon++
		housePaidOut += b.Payout
		sendUgnot(cur, b.Player, b.Payout)
	} else {
		bankroll += b.Stake
	}
}

func maybeFinalizeRound(r *HouseRound) {
	if r.Finalized || r.HouseSecret == "" {
		return
	}
	for _, b := range bets {
		if b.RoundID == r.ID && !b.Resolved {
			return
		}
	}
	finalizeRound(r)
}

func finalizeRound(r *HouseRound) {
	r.Finalized = true
	houseRoundsPlayed++
	if activeRoundID == r.ID {
		activeRoundID = 0
	}
}

func mustRound(id int) *HouseRound {
	r, ok := rounds[id]
	if !ok {
		panic("no such round")
	}
	return r
}

func mustBet(id int) *Wager {
	b, ok := bets[id]
	if !ok {
		panic("no such bet")
	}
	return b
}

// Bankroll returns the house bankroll in ugnot (including amounts
// reserved for open bets).
func Bankroll() int64 { return bankroll }

// ReservedLiability returns the total win profit reserved for
// unresolved house bets.
func ReservedLiability() int64 { return reserved }

// ActiveRound returns the active house round id, or 0 if none.
func ActiveRound() int { return activeRoundID }

// GetRound returns a one-line summary of a house round.
func GetRound(id int) string {
	r := mustRound(id)
	state := "betting"
	switch {
	case r.Defaulted:
		state = "house-defaulted"
	case r.Finalized:
		state = "finalized"
	case r.HouseSecret != "":
		state = "house-revealed"
	case runtime.ChainHeight() > r.BetDeadline:
		state = "revealing"
	}
	return "round " + strconv.Itoa(r.ID) + " state " + state +
		" bet-deadline " + strconv.FormatInt(r.BetDeadline, 10) +
		" reveal-deadline " + strconv.FormatInt(r.RevealDeadline, 10)
}

// GetBet returns a one-line summary of a house bet.
func GetBet(id int) string {
	b := mustBet(id)
	return "bet " + strconv.Itoa(b.ID) + " round " + strconv.Itoa(b.RoundID) +
		" player " + b.Player.String() +
		" type " + strconv.Itoa(int(b.BetType)) +
		" stake " + strconv.FormatInt(b.Stake, 10) + "ugnot" +
		" roll " + strconv.Itoa(b.Roll) +
		" payout " + strconv.FormatInt(b.Payout, 10) + "ugnot"
}

// GetDuel returns a one-line summary of a duel. Addresses are chain-issued
// bech32 strings, not free-form input.
func GetDuel(id int) string {
	d := mustDuel(id)
	return "duel " + strconv.Itoa(d.ID) + " stake " + strconv.FormatInt(d.Stake, 10) +
		"ugnot status " + strconv.Itoa(int(d.Status)) + " winner " + d.Winner.String()
}

// Render shows aggregate state for both modes, PvP duel first (the
// headline mode). All numbers are realm-computed; the path is attacker
// controlled and is never reflected into the output.
func Render(path string) string {
	open := 0
	matched := 0
	settled := 0
	for _, d := range duels {
		switch d.Status {
		case StatusOpen:
			open++
		case StatusMatched:
			matched++
		case StatusSettled:
			settled++
		}
	}
	out := "# Tavern Dice Duel\n\n"
	out += "## PvP duel (headline mode)\n\nProvably fair: both duelists escrow ugnot and commit a secret hash, then reveal; dice derive from both secrets. Higher two-dice sum wins the pot minus a 1% tavern fee; ties refund; a duelist who never reveals forfeits to the revealer.\n\n"
	out += "Duels played: " + strconv.Itoa(nextID-1) +
		" · open: " + strconv.Itoa(open) +
		" · in reveal: " + strconv.Itoa(matched) +
		" · settled: " + strconv.Itoa(settled) +
		" · tavern fee jar: " + strconv.FormatInt(feeJar, 10) + "ugnot\n"
	out += "\n## House table (second mode)\n\nPlay solo against the tavern bankroll. Each round the house pre-commits a secret hash before betting opens; you bet with your own secret commitment, and the two-dice roll derives from both secrets. If the house never reveals, revealed bets win automatically at full payout. Payouts (total return, stake included): Low (2-6) 2.3x, High (8-12) 2.3x, Seven 5.7x — a transparent house edge of about 4.2%. Every bet's win profit is reserved against the bankroll and capped at a quarter of the unreserved bankroll, so the table can always pay.\n\n"
	houseState := "no active round"
	if activeRoundID != 0 {
		r := rounds[activeRoundID]
		switch {
		case r.HouseSecret != "":
			houseState = "round " + strconv.Itoa(r.ID) + " settling (house revealed)"
		case runtime.ChainHeight() > r.BetDeadline:
			houseState = "round " + strconv.Itoa(r.ID) + " in reveal phase"
		default:
			houseState = "round " + strconv.Itoa(r.ID) + " accepting bets"
		}
	}
	out += "Bankroll: " + strconv.FormatInt(bankroll, 10) + "ugnot" +
		" · reserved for open bets: " + strconv.FormatInt(reserved, 10) + "ugnot" +
		" · " + houseState +
		" · rounds played: " + strconv.Itoa(houseRoundsPlayed) +
		" · bets placed: " + strconv.Itoa(houseBetsPlaced) +
		" · bets won: " + strconv.Itoa(houseBetsWon) +
		" · paid to winners: " + strconv.FormatInt(housePaidOut, 10) + "ugnot\n"
	return out
}
