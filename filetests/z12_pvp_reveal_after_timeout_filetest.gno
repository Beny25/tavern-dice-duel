// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/bandit/taverndice"
)

func main(cur realm) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger")
	opponent := chain.PackageAddress("gno.land/r/test/opponent")

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", 1000}})
	id := taverndice.OpenDuel(cross(cur), 1000, taverndice.CommitOf("alpha-secret"))

	testing.SetRealm(testing.NewUserRealm(opponent))
	testing.SetOriginSend(chain.Coins{{"ugnot", 1000}})
	taverndice.AcceptDuel(cross(cur), id, taverndice.CommitOf("beta-secret"))

	testing.SetRealm(testing.NewUserRealm(challenger))
	taverndice.Reveal(cross(cur), id, "alpha-secret")

	// Timeout lands first after the deadline and settles the duel;
	// the opponent's reveal afterwards must be refused. IssueCoins
	// funds the realm escrow the payout draws from (filetest envelopes
	// do not move coins by themselves).
	testing.IssueCoins(chain.PackageAddress("gno.land/r/bandit/taverndice"), chain.Coins{{"ugnot", 2000}})
	testing.SetHeight(1000000)
	taverndice.ClaimTimeout(cross(cur), id)
	testing.SetRealm(testing.NewUserRealm(opponent))
	taverndice.Reveal(cross(cur), id, "beta-secret")
}

// Error:
// duel not in reveal phase
