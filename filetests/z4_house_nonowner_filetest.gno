// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/bandit/taverndice"
)

func main(cur realm) {
	other := chain.PackageAddress("gno.land/r/test/notowner")

	// Only the realm owner may post the house commitment.
	testing.SetRealm(testing.NewUserRealm(other))
	taverndice.HouseCommit(cross(cur), taverndice.CommitOf("house-secret"))
}

// Error:
// only the realm owner can do that
