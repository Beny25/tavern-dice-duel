// PKGPATH: gno.land/r/test
package test

import (
	"gno.land/r/g1x65zaklt0cw4peqak855d2hrhql9n4lf9zy3vk/taverndice2"
)

func main(cur realm) {
	// No bets exist yet: an unknown bet id must panic rather than
	// return some commitment. (Unknown round and unknown duel panic
	// through the same must* guards.)
	_ = taverndice2.BetCommitment(999999)
}

// Error:
// no such bet
