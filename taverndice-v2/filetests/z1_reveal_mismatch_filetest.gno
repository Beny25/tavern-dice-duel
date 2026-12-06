// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2"
)

func main(cur realm) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger")
	opponent := chain.PackageAddress("gno.land/r/test/opponent")
	stake := int64(500)

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	id := taverndice2.OpenDuel(cross(cur), stake, taverndice2.CommitOf("real-secret"))

	testing.SetRealm(testing.NewUserRealm(opponent))
	testing.SetOriginSend(chain.Coins{{"ugnot", stake}})
	taverndice2.AcceptDuel(cross(cur), id, taverndice2.CommitOf("other-secret"))

	// Wrong secret: the commitment gate must abort the reveal.
	taverndice2.Reveal(cross(cur), id, "wrong-secret")
}

// Error:
// secret does not match commitment
