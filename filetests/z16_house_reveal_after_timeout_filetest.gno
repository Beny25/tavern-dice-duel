// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/bandit/taverndice"
)

func main(cur realm) {
	owner := taverndice.Owner()
	if len(owner) == 0 {
		owner = chain.PackageAddress("gno.land/r/test/houseowner")
		testing.SetRealm(testing.NewUserRealm(owner))
		taverndice.InitOwner(cross(cur))
	}
	player := chain.PackageAddress("gno.land/r/test/houseplayer")

	testing.SetRealm(testing.NewUserRealm(owner))
	testing.SetOriginSend(chain.Coins{{"ugnot", 100000}})
	taverndice.FundBankroll(cross(cur))
	roundID := taverndice.HouseCommit(cross(cur), taverndice.CommitOf("house-secret"))

	testing.SetRealm(testing.NewUserRealm(player))
	testing.SetOriginSend(chain.Coins{{"ugnot", 1000}})
	betID := taverndice.HouseBet(cross(cur), roundID, 2, 1000, taverndice.CommitOf("player-secret"))
	taverndice.PlayerReveal(cross(cur), betID, "player-secret")

	// The timeout lands first and finalizes the round; a house reveal
	// afterwards must be refused. IssueCoins funds the realm balance
	// the timeout payout draws from.
	testing.IssueCoins(chain.PackageAddress("gno.land/r/bandit/taverndice"), chain.Coins{{"ugnot", 101000}})
	testing.SetHeight(1000000)
	taverndice.ClaimHouseTimeout(cross(cur), roundID)
	testing.SetRealm(testing.NewUserRealm(owner))
	taverndice.HouseReveal(cross(cur), roundID, "house-secret")
}

// Error:
// round already finalized
