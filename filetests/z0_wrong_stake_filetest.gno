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
	// Stake is 1000ugnot but only 999ugnot is sent: the payment check
	// must abort the call.
	testing.SetOriginSend(chain.Coins{{"ugnot", 999}})
	taverndice.OpenDuel(cross(cur), 1000, taverndice.CommitOf("alpha-secret"))
}

// Error:
// wrong stake amount: send exactly the duel stake in ugnot
