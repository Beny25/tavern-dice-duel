package taverndice

import (
	"strconv"
	"testing"

	"chain"
	"chain/banker"
)

var pkgAddr = chain.PackageAddress("gno.land/r/bandit/taverndice")

func ugnotBalance(addr address) int64 {
	return banker.NewReadonlyBanker().GetCoin(addr, "ugnot")
}

// escrowStakes simulates the two stake payments landing at the realm
// address (in a live tx the -send envelope moves them; SetOriginSend only
// sets the envelope the payment check reads).
func escrowStakes(stake int64) {
	testing.IssueCoins(pkgAddr, chain.Coins{{"ugnot", 2 * stake}})
}

func TestCommitRevealSettlesBanker(cur realm, t *testing.T) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger1")
	opponent := chain.PackageAddress("gno.land/r/test/opponent1")
	stake := int64(1000)
	feeBefore := FeeJar()
	pkgBefore := ugnotBalance(pkgAddr)
	escrowStakes(stake)

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	id := OpenDuel(cross(cur), stake, CommitOf("alpha-secret"))

	testing.SetRealm(testing.NewUserRealm(opponent))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	AcceptDuel(cross(cur), id, CommitOf("beta-secret"))

	testing.SetRealm(testing.NewUserRealm(challenger))
	Reveal(cross(cur), id, "alpha-secret")
	testing.SetRealm(testing.NewUserRealm(opponent))
	Reveal(cross(cur), id, "beta-secret")

	d := duels[id]
	if d.Status != StatusSettled {
		t.Fatal("duel should be settled after both reveals")
	}
	// Expected winner from the same roll derivation the realm uses.
	c := roll("alpha-secret", "beta-secret", "c")
	o := roll("alpha-secret", "beta-secret", "o")
	if c == o {
		if ugnotBalance(challenger) != stake || ugnotBalance(opponent) != stake {
			t.Fatalf("tie must refund both stakes: c=%d o=%d", ugnotBalance(challenger), ugnotBalance(opponent))
		}
		return
	}
	winner, loser := challenger, opponent
	if o > c {
		winner, loser = opponent, challenger
	}
	fee := 2 * stake / 100
	if got := ugnotBalance(winner); got != 2*stake-fee {
		t.Fatalf("winner balance: got %d want %d", got, 2*stake-fee)
	}
	if got := ugnotBalance(loser); got != 0 {
		t.Fatalf("loser balance: got %d want 0", got)
	}
	if got := ugnotBalance(pkgAddr); got != pkgBefore+fee {
		t.Fatalf("realm balance should retain only the fee: got %d want %d", got, pkgBefore+fee)
	}
	if FeeJar() != feeBefore+fee {
		t.Fatalf("fee jar: got %d want %d", FeeJar(), feeBefore+fee)
	}
	if d.Winner != winner {
		t.Fatalf("recorded winner mismatch")
	}
}

func TestRevealMismatchGate(cur realm, t *testing.T) {
	// The abort itself is covered by filetests/z1_reveal_mismatch_filetest.gno;
	// here we assert the commitment gate and untouched state.
	challenger := chain.PackageAddress("gno.land/r/test/challenger3")
	opponent := chain.PackageAddress("gno.land/r/test/opponent3")
	stake := int64(500)
	escrowStakes(stake)

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	id := OpenDuel(cross(cur), stake, CommitOf("real-secret"))

	testing.SetRealm(testing.NewUserRealm(opponent))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	AcceptDuel(cross(cur), id, CommitOf("other-secret"))

	d := duels[id]
	if CommitOf("wrong-secret") == d.CommitO {
		t.Fatal("wrong secret must not match opponent commitment")
	}
	if CommitOf("other-secret") != d.CommitO {
		t.Fatal("right secret must match opponent commitment")
	}
	if d.SecretO != "" || d.Status != StatusMatched {
		t.Fatal("duel must remain matched with no secret recorded")
	}
}

func TestTimeoutRevealerWins(cur realm, t *testing.T) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger4")
	opponent := chain.PackageAddress("gno.land/r/test/opponent4")
	stake := int64(1000)
	escrowStakes(stake)
	feeBefore := FeeJar()
	pkgBefore := ugnotBalance(pkgAddr)

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	id := OpenDuel(cross(cur), stake, CommitOf("alpha-secret"))

	testing.SetRealm(testing.NewUserRealm(opponent))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	AcceptDuel(cross(cur), id, CommitOf("beta-secret"))

	testing.SetRealm(testing.NewUserRealm(challenger))
	Reveal(cross(cur), id, "alpha-secret")

	d := duels[id]
	testing.SetHeight(d.Deadline + 1)
	ClaimTimeout(cross(cur), id)

	fee := 2 * stake / 100
	if d.Status != StatusSettled || d.Winner != challenger {
		t.Fatal("revealer must win on timeout")
	}
	if got := ugnotBalance(challenger); got != 2*stake-fee {
		t.Fatalf("revealer balance: got %d want %d", got, 2*stake-fee)
	}
	if got := ugnotBalance(opponent); got != 0 {
		t.Fatalf("silent opponent balance: got %d want 0", got)
	}
	if FeeJar() != feeBefore+fee {
		t.Fatalf("fee jar: got %d want %d", FeeJar(), feeBefore+fee)
	}
	if got := ugnotBalance(pkgAddr); got != pkgBefore-(2*stake-fee) {
		t.Fatalf("realm balance: got %d want %d", got, pkgBefore-(2*stake-fee))
	}
}

func TestTimeoutNeitherRefunds(cur realm, t *testing.T) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger5")
	opponent := chain.PackageAddress("gno.land/r/test/opponent5")
	stake := int64(700)
	escrowStakes(stake)

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	id := OpenDuel(cross(cur), stake, CommitOf("alpha-secret"))

	testing.SetRealm(testing.NewUserRealm(opponent))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	AcceptDuel(cross(cur), id, CommitOf("beta-secret"))

	d := duels[id]
	testing.SetHeight(d.Deadline + 1)
	ClaimTimeout(cross(cur), id)

	if d.Status != StatusSettled {
		t.Fatal("duel should be settled after timeout refund")
	}
	if got := ugnotBalance(challenger); got != stake {
		t.Fatalf("challenger refund: got %d want %d", got, stake)
	}
	if got := ugnotBalance(opponent); got != stake {
		t.Fatalf("opponent refund: got %d want %d", got, stake)
	}
}

func TestCancelOpenDuelRefunds(cur realm, t *testing.T) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger6")
	stake := int64(300)
	testing.IssueCoins(pkgAddr, chain.Coins{{"ugnot", stake}})

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	id := OpenDuel(cross(cur), stake, CommitOf("alpha-secret"))

	CancelOpenDuel(cross(cur), id)
	if duels[id].Status != StatusSettled {
		t.Fatal("cancelled duel should be settled")
	}
	if got := ugnotBalance(challenger); got != stake {
		t.Fatalf("cancel refund: got %d want %d", got, stake)
	}
}

func TestNeitherSecretAloneDeterminesRoll(cur realm, t *testing.T) {
	// Same challenger secret, different opponent secrets must be able to
	// change the challenger's roll — the fairness property.
	base := roll("fixed-c", "opp-0", "c")
	changed := false
	for _, opp := range []string{"opp-1", "opp-2", "opp-3", "opp-4", "opp-5", "opp-6", "opp-7", "opp-8"} {
		if roll("fixed-c", opp, "c") != base {
			changed = true
		}
	}
	if !changed {
		t.Fatal("opponent secret should influence challenger roll")
	}
}

// ---- House table tests ----

func fundBankrollForTest(cur realm, amount int64) {
	if len(owner) == 0 {
		// Test harness runs init without a previous realm; claim
		// ownership the way a deployer would verify it after deploy.
		testing.SetRealm(testing.NewUserRealm(chain.PackageAddress("gno.land/r/test/houseowner")))
		InitOwner(cross(cur))
	}
	testing.IssueCoins(pkgAddr, chain.Coins{{"ugnot", amount}})
	testing.SetRealm(testing.NewUserRealm(owner))
	testing.SetOriginSend(chain.Coins{{"ugnot", amount}})
	FundBankroll(cross(cur))
}

func openRoundForTest(cur realm, houseSecret string) int {
	testing.SetRealm(testing.NewUserRealm(owner))
	return HouseCommit(cross(cur), CommitOf(houseSecret))
}

func placeHouseBet(cur realm, player address, roundID int, betType int, stake int64, secret string) int {
	testing.IssueCoins(pkgAddr, chain.Coins{{"ugnot", stake}})
	testing.SetRealm(testing.NewUserRealm(player))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	return HouseBet(cross(cur), roundID, betType, stake, CommitOf(secret))
}

// findPlayerSecret searches deterministic player secrets whose roll
// against the house secret (for the next bet id) satisfies want.
func findPlayerSecret(houseSecret string, roundID int, want func(int) bool) string {
	for i := 0; ; i++ {
		s := "player-secret-" + strconv.Itoa(i)
		if want(houseRoll(houseSecret, s, roundID, nextBetID)) {
			return s
		}
	}
}

func TestHouseWinPaysOutConserves(cur realm, t *testing.T) {
	player := chain.PackageAddress("gno.land/r/test/houseplayer1")
	stake := int64(1000)
	bankrollBefore := bankroll
	pkgBefore := ugnotBalance(pkgAddr)

	fundBankrollForTest(cur, 100000)
	roundID := openRoundForTest(cur, "house-secret-w")
	secret := findPlayerSecret("house-secret-w", roundID, func(r int) bool { return r >= 8 })
	betID := placeHouseBet(cur, player, roundID, int(BetHigh), stake, secret)
	if reserved != 1300 {
		t.Fatalf("reserved after bet: got %d want 1300", reserved)
	}

	r := rounds[roundID]
	testing.SetHeight(r.BetDeadline + 1)
	// House reveals first; the player's reveal settles the bet.
	testing.SetRealm(testing.NewUserRealm(owner))
	HouseReveal(cross(cur), roundID, "house-secret-w")
	testing.SetRealm(testing.NewUserRealm(player))
	PlayerReveal(cross(cur), betID, secret)

	b := bets[betID]
	if !b.Resolved || !b.Won || b.Roll < 8 {
		t.Fatalf("bet should be a resolved win: %+v", b)
	}
	if got := ugnotBalance(player); got != 2300 {
		t.Fatalf("winner balance: got %d want 2300", got)
	}
	if bankroll != bankrollBefore+100000-1300 {
		t.Fatalf("bankroll: got %d want %d", bankroll, bankrollBefore+100000-1300)
	}
	if reserved != 0 {
		t.Fatalf("reserved after settle: got %d want 0", reserved)
	}
	if got := ugnotBalance(pkgAddr); got != pkgBefore+100000+stake-2300 {
		t.Fatalf("realm balance conservation: got %d want %d", got, pkgBefore+100000+stake-2300)
	}
	if !r.Finalized || activeRoundID != 0 {
		t.Fatal("round should finalize once every bet is resolved")
	}
}

func TestHouseLoseKeepsStake(cur realm, t *testing.T) {
	player := chain.PackageAddress("gno.land/r/test/houseplayer2")
	stake := int64(1000)
	bankrollBefore := bankroll
	pkgBefore := ugnotBalance(pkgAddr)

	fundBankrollForTest(cur, 100000)
	roundID := openRoundForTest(cur, "house-secret-l")
	secret := findPlayerSecret("house-secret-l", roundID, func(r int) bool { return r <= 6 })
	betID := placeHouseBet(cur, player, roundID, int(BetHigh), stake, secret)

	r := rounds[roundID]
	testing.SetHeight(r.BetDeadline + 1)
	// Player reveals first; the house reveal settles the bet.
	testing.SetRealm(testing.NewUserRealm(player))
	PlayerReveal(cross(cur), betID, secret)
	testing.SetRealm(testing.NewUserRealm(owner))
	HouseReveal(cross(cur), roundID, "house-secret-l")

	b := bets[betID]
	if !b.Resolved || b.Won || b.Roll > 6 {
		t.Fatalf("bet should be a resolved loss: %+v", b)
	}
	if got := ugnotBalance(player); got != 0 {
		t.Fatalf("loser balance: got %d want 0", got)
	}
	if bankroll != bankrollBefore+100000+stake {
		t.Fatalf("bankroll: got %d want %d", bankroll, bankrollBefore+100000+stake)
	}
	if reserved != 0 {
		t.Fatalf("reserved after settle: got %d want 0", reserved)
	}
	if got := ugnotBalance(pkgAddr); got != pkgBefore+100000+stake {
		t.Fatalf("realm balance conservation: got %d want %d", got, pkgBefore+100000+stake)
	}
	if !r.Finalized {
		t.Fatal("round should finalize after settlement")
	}
}

func TestHouseNonRevealAutoWin(cur realm, t *testing.T) {
	player := chain.PackageAddress("gno.land/r/test/houseplayer3")
	third := chain.PackageAddress("gno.land/r/test/houseplayer3b")
	stake := int64(1000)
	bankrollBefore := bankroll

	fundBankrollForTest(cur, 100000)
	roundID := openRoundForTest(cur, "house-secret-a")
	// Pick a secret pair that would LOSE on the roll: auto-win must
	// pay in full anyway, proving the house cannot abort its way out.
	secret := findPlayerSecret("house-secret-a", roundID, func(r int) bool { return r <= 6 })
	betID := placeHouseBet(cur, player, roundID, int(BetHigh), stake, secret)

	r := rounds[roundID]
	testing.SetHeight(r.BetDeadline + 1)
	testing.SetRealm(testing.NewUserRealm(player))
	PlayerReveal(cross(cur), betID, secret)

	testing.SetHeight(r.RevealDeadline + 1)
	testing.SetRealm(testing.NewUserRealm(third))
	ClaimHouseTimeout(cross(cur), roundID)

	b := bets[betID]
	if !b.Resolved || !b.Won {
		t.Fatalf("revealed bet must auto-win on house non-reveal: %+v", b)
	}
	if got := ugnotBalance(player); got != 2300 {
		t.Fatalf("auto-win payout: got %d want 2300", got)
	}
	if bankroll != bankrollBefore+100000-1300 {
		t.Fatalf("bankroll: got %d want %d", bankroll, bankrollBefore+100000-1300)
	}
	if reserved != 0 {
		t.Fatalf("reserved after auto-win: got %d want 0", reserved)
	}
	if !r.Defaulted || !r.Finalized || activeRoundID != 0 {
		t.Fatal("round should be defaulted and finalized")
	}
}

func TestHouseDoubleNonRevealRefunds(cur realm, t *testing.T) {
	player := chain.PackageAddress("gno.land/r/test/houseplayer4")
	stake := int64(1000)
	bankrollBefore := bankroll

	fundBankrollForTest(cur, 100000)
	roundID := openRoundForTest(cur, "house-secret-r")
	betID := placeHouseBet(cur, player, roundID, int(BetSeven), stake, "never-revealed")

	r := rounds[roundID]
	testing.SetHeight(r.RevealDeadline + 1)
	ClaimHouseTimeout(cross(cur), roundID)

	b := bets[betID]
	if !b.Resolved || b.Won || b.Payout != stake {
		t.Fatalf("unrevealed bet must refund on house default: %+v", b)
	}
	if got := ugnotBalance(player); got != stake {
		t.Fatalf("refund balance: got %d want %d", got, stake)
	}
	if bankroll != bankrollBefore+100000 {
		t.Fatalf("bankroll must be untouched by a refund: got %d want %d", bankroll, bankrollBefore+100000)
	}
	if reserved != 0 {
		t.Fatalf("reserved after refund: got %d want 0", reserved)
	}
}

func TestHouseUnrevealedForfeitsAfterHouseReveal(cur realm, t *testing.T) {
	player := chain.PackageAddress("gno.land/r/test/houseplayer5")
	stake := int64(1000)
	bankrollBefore := bankroll

	fundBankrollForTest(cur, 100000)
	roundID := openRoundForTest(cur, "house-secret-f")
	betID := placeHouseBet(cur, player, roundID, int(BetLow), stake, "withheld-secret")

	r := rounds[roundID]
	testing.SetHeight(r.BetDeadline + 1)
	testing.SetRealm(testing.NewUserRealm(owner))
	HouseReveal(cross(cur), roundID, "house-secret-f")
	if r.Finalized {
		t.Fatal("round must not finalize while a bet is unrevealed")
	}

	testing.SetHeight(r.RevealDeadline + 1)
	SettleHouseRound(cross(cur), roundID)

	b := bets[betID]
	if !b.Resolved || b.Won || b.Payout != 0 {
		t.Fatalf("withheld reveal must forfeit: %+v", b)
	}
	if got := ugnotBalance(player); got != 0 {
		t.Fatalf("forfeiting player balance: got %d want 0", got)
	}
	if bankroll != bankrollBefore+100000+stake {
		t.Fatalf("bankroll: got %d want %d", bankroll, bankrollBefore+100000+stake)
	}
	if reserved != 0 || !r.Finalized {
		t.Fatal("round should be finalized with no reservation left")
	}
}

func TestHouseCapBoundaryAndWithdrawRespectsReserved(cur realm, t *testing.T) {
	player := chain.PackageAddress("gno.land/r/test/houseplayer6")
	stake := int64(1000) // Seven liability 4700; cap needs bankroll-reserved >= 18800
	// The harness resets coin balances per test but realm vars persist;
	// reset the accounting baseline so the cap boundary is exact.
	bankroll = 0
	reserved = 0
	pkgBefore := ugnotBalance(pkgAddr)
	ownerBefore := ugnotBalance(owner)

	fundBankrollForTest(cur, 18800)
	roundID := openRoundForTest(cur, "house-secret-c")
	// Boundary: liability*4 == unreserved bankroll must be accepted.
	secret := findPlayerSecret("house-secret-c", roundID, func(r int) bool { return r != 7 })
	betID := placeHouseBet(cur, player, roundID, int(BetSeven), stake, secret)
	if reserved != 4700 {
		t.Fatalf("reserved after Seven bet: got %d want 4700", reserved)
	}

	// Withdraw everything not reserved; the reserved 4700 must stay.
	testing.SetRealm(testing.NewUserRealm(owner))
	WithdrawBankroll(cross(cur), 18800-4700)
	if bankroll != 4700 {
		t.Fatalf("bankroll after withdraw: got %d want 4700", bankroll)
	}
	if got := ugnotBalance(owner); got != ownerBefore+18800-4700 {
		t.Fatalf("owner balance after withdraw: got %d want %d", got, ownerBefore+18800-4700)
	}

	r := rounds[roundID]
	testing.SetHeight(r.BetDeadline + 1)
	testing.SetRealm(testing.NewUserRealm(player))
	PlayerReveal(cross(cur), betID, secret)
	testing.SetRealm(testing.NewUserRealm(owner))
	HouseReveal(cross(cur), roundID, "house-secret-c")

	if bets[betID].Won {
		t.Fatal("test setup: Seven bet must lose with roll != 7")
	}
	if bankroll != 4700+stake {
		t.Fatalf("bankroll after losing settle: got %d want %d", bankroll, 4700+stake)
	}
	if got := ugnotBalance(pkgAddr); got != pkgBefore+18800+stake-(18800-4700) {
		t.Fatalf("realm balance conservation: got %d want %d", got, pkgBefore+18800+stake-(18800-4700))
	}
	if reserved != 0 || !r.Finalized {
		t.Fatal("round should be finalized with no reservation left")
	}
}

func TestHouseRollNeedsBothSecrets(cur realm, t *testing.T) {
	// Fixed house secret, varying player secrets must be able to
	// change the roll; fixed secrets, varying bet ids must too.
	base := houseRoll("fixed-h", "p-0", 1, 1)
	changed := false
	for _, p := range []string{"p-1", "p-2", "p-3", "p-4", "p-5", "p-6", "p-7", "p-8"} {
		if houseRoll("fixed-h", p, 1, 1) != base {
			changed = true
		}
	}
	if !changed {
		t.Fatal("player secret should influence the roll")
	}
	changed = false
	for _, id := range []int{2, 3, 4, 5, 6, 7, 8, 9} {
		if houseRoll("fixed-h", "p-0", 1, id) != base {
			changed = true
		}
	}
	if !changed {
		t.Fatal("bet id should influence the roll")
	}
}
