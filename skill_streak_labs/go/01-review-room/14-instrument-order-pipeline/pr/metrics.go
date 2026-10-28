package processor

import (
	"fmt"
	"strings"
	"sync"
)

// This file is the existing internal/metrics package (unchanged by the PR),
// inlined so the exercise compiles with the standard library only. It follows
// the Prometheus client's semantics: a CounterVec keeps one series per distinct
// label-value combination, and MustRegister panics on a duplicate name.

type Registry struct {
	mu    sync.Mutex
	names map[string]*CounterVec
}

var DefaultRegistry = NewRegistry()

func NewRegistry() *Registry { return &Registry{names: map[string]*CounterVec{}} }

func (r *Registry) MustRegister(c *CounterVec) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if _, dup := r.names[c.name]; dup {
		panic(fmt.Sprintf("duplicate metrics collector registration attempted: %s", c.name))
	}
	r.names[c.name] = c
}

type CounterVec struct {
	name   string
	labels []string
	mu     sync.Mutex
	series map[string]float64
}

func NewCounterVec(name string, labelNames ...string) *CounterVec {
	return &CounterVec{name: name, labels: labelNames, series: map[string]float64{}}
}

func (c *CounterVec) Inc(labelValues ...string) {
	if len(labelValues) != len(c.labels) {
		panic("label cardinality mismatch for " + c.name)
	}
	c.mu.Lock()
	c.series[strings.Join(labelValues, "\xff")]++
	c.mu.Unlock()
}

// SeriesCount reports how many time series this vector exports.
func (c *CounterVec) SeriesCount() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.series)
}

func (c *CounterVec) Total() float64 {
	c.mu.Lock()
	defer c.mu.Unlock()
	var t float64
	for _, v := range c.series {
		t += v
	}
	return t
}
