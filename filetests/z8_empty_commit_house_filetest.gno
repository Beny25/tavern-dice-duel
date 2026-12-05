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

	// The empty secret's commitment must be refused even from the owner.
	testing.SetRealm(testing.NewUserRealm(owner))
	taverndice.HouseCommit(cross(cur), taverndice.CommitOf(""))
}

// Error:
// empty-secret commitment not allowed
