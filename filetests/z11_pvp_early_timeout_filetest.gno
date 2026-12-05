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

	// The reveal window is still open: timeout must be refused.
	taverndice.ClaimTimeout(cross(cur), id)
}

// Error:
// reveal window still open
