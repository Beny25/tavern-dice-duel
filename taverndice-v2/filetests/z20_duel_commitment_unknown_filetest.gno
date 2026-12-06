// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2"
)

func main(cur realm) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger")

	testing.SetRealm(testing.NewUserRealm(challenger))
	testing.SetOriginSend(chain.Coins{{"ugnot", 1000}})
	id := taverndice2.OpenDuel(cross(cur), 1000, taverndice2.CommitOf("alpha-secret"))

	// Only sides 0 (challenger) and 1 (opponent) exist: an unknown
	// side must panic rather than return some commitment.
	_ = taverndice2.DuelCommitment(id, 2)
}

// Error:
// unknown side
