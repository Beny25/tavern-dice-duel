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

	// Regression lock: a player reveal past the deadline is refused.
	testing.SetHeight(1000000)
	taverndice.PlayerReveal(cross(cur), betID, "player-secret")
}

// Error:
// reveal window closed
