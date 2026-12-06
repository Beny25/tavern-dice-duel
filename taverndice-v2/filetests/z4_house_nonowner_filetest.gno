// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2"
)

func main(cur realm) {
	other := chain.PackageAddress("gno.land/r/test/notowner")

	// Only the realm owner may post the house commitment.
	testing.SetRealm(testing.NewUserRealm(other))
	taverndice2.HouseCommit(cross(cur), taverndice2.CommitOf("house-secret"))
}

// Error:
// only the realm owner can do that
