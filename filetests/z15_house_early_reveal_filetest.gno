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

	testing.SetRealm(testing.NewUserRealm(owner))
	testing.SetOriginSend(chain.Coins{{"ugnot", 100000}})
	taverndice.FundBankroll(cross(cur))
	roundID := taverndice.HouseCommit(cross(cur), taverndice.CommitOf("house-secret"))

	// Betting is still open (height <= BetDeadline): the house must not
	// reveal its secret yet.
	taverndice.HouseReveal(cross(cur), roundID, "house-secret")
}

// Error:
// betting still open
