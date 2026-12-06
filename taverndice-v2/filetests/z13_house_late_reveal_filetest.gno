// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2"
)

func main(cur realm) {
	owner := taverndice2.Owner()
	if len(owner) == 0 {
		owner = chain.PackageAddress("gno.land/r/test/houseowner")
		testing.SetRealm(testing.NewUserRealm(owner))
		taverndice2.InitOwner(cross(cur))
	}
	player := chain.PackageAddress("gno.land/r/test/houseplayer")

	testing.SetRealm(testing.NewUserRealm(owner))
	testing.SetOriginSend(chain.Coins{{"ugnot", 100000}})
	taverndice2.FundBankroll(cross(cur))
	roundID := taverndice2.HouseCommit(cross(cur), taverndice2.CommitOf("house-secret"))

	testing.SetRealm(testing.NewUserRealm(player))
	testing.SetOriginSend(chain.Coins{{"ugnot", 1000}})
	betID := taverndice2.HouseBet(cross(cur), roundID, 2, 1000, taverndice2.CommitOf("player-secret"))
	taverndice2.PlayerReveal(cross(cur), betID, "player-secret")

	// Past the reveal deadline the house reveal must be refused; only
	// the timeout path may settle the round from here.
	testing.SetHeight(1000000)
	testing.SetRealm(testing.NewUserRealm(owner))
	taverndice2.HouseReveal(cross(cur), roundID, "house-secret")
}

// Error:
// reveal window closed
