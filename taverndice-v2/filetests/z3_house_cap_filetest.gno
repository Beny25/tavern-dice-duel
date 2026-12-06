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

	// Bankroll 1000ugnot cannot cover a Seven bet's 4700ugnot profit
	// liability under the quarter-of-unreserved cap: must abort.
	testing.SetRealm(testing.NewUserRealm(owner))
	testing.SetOriginSend(chain.Coins{{"ugnot", 1000}})
	taverndice2.FundBankroll(cross(cur))
	roundID := taverndice2.HouseCommit(cross(cur), taverndice2.CommitOf("house-secret"))

	testing.SetRealm(testing.NewUserRealm(player))
	testing.SetOriginSend(chain.Coins{{"ugnot", 1000}})
	taverndice2.HouseBet(cross(cur), roundID, 1, 1000, taverndice2.CommitOf("player-secret"))
}

// Error:
// bet exceeds the bankroll cap
