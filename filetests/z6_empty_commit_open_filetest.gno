// PKGPATH: gno.land/r/test
package test

import (
	"chain"
	"testing"

	"gno.land/r/bandit/taverndice"
)

func main(cur realm) {
	challenger := chain.PackageAddress("gno.land/r/test/challenger")
	testing.SetRealm(testing.NewUserRealm(challenger))
	// The commitment of the empty secret must be refused at the door.
	testing.SetOriginSend(chain.Coins{{"ugnot", 1000}})
	taverndice.OpenDuel(cross(cur), 1000, taverndice.CommitOf(""))
}

// Error:
// empty-secret commitment not allowed
