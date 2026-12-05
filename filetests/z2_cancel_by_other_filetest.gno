// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/bandit/taverndice"
)

func main(cur realm) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger")
	other := chain.PackageAddress("gno.land/r/test/other")
	stake := int64(300)

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	id := taverndice.OpenDuel(cross(cur), stake, taverndice.CommitOf("alpha-secret"))

	// A third party cannot cancel someone else's open duel.
	testing.SetRealm(testing.NewUserRealm(other))
	taverndice.CancelOpenDuel(cross(cur), id)
}

// Error:
// only the challenger can cancel an open duel
