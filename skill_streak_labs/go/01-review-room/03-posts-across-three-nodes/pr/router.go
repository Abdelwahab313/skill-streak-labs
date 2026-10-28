package shard

import (
	"encoding/binary"
	"hash/maphash"
)

// Router maps an author to one of the posts shards.
type Router struct {
	seed  maphash.Seed
	nodes []Node
}

func NewRouter(nodes []Node) *Router {
	return &Router{seed: maphash.MakeSeed(), nodes: nodes}
}

func (r *Router) For(authorID int64) Node {
	return r.nodes[r.index(authorID)]
}

func (r *Router) index(authorID int64) int {
	var buf [8]byte
	binary.BigEndian.PutUint64(buf[:], uint64(authorID))
	var h maphash.Hash
	h.SetSeed(r.seed)
	_, _ = h.Write(buf[:])
	return int(h.Sum64() % uint64(len(r.nodes)))
}

func (r *Router) All() []Node { return r.nodes }
