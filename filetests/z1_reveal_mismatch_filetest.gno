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
	stake := int64(500)

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	id := taverndice.OpenDuel(cross(cur), stake, taverndice.CommitOf("real-secret"))

	testing.SetRealm(testing.NewUserRealm(opponent))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	taverndice.AcceptDuel(cross(cur), id, taverndice.CommitOf("other-secret"))

	// Wrong secret: the commitment gate must abort the reveal.
	taverndice.Reveal(cross(cur), id, "wrong-secret")
}

// Error:
// secret does not match commitment
