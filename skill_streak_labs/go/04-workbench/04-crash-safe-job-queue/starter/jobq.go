package jobq

import (
	"errors"
	"time"
)

type Clock interface {
	Now() time.Time
}

type State string

const (
	StateReady      State = "ready"
	StateInProgress State = "in_progress"
	StateDone       State = "done"
	StateDead       State = "dead"
)

type Job struct {
	ID             string
	Payload        []byte
	State          State
	Attempts       int // number of times the job has been claimed
	RunAt          time.Time
	Owner          string
	LeaseUntil     time.Time
	Token          int64 // fencing token: increases on every claim
	IdempotencyKey string
	LastError      string
	Seq            int64
}

// Lease is what a worker holds while it owns a job.
type Lease struct {
	JobID   string
	Owner   string
	Token   int64
	Payload []byte
	Attempt int
}

type Config struct {
	LeaseDuration time.Duration // default 30s
	BaseBackoff   time.Duration // 0 = retry immediately; delay after failure n is in [d, 1.5d], d = min(Base*2^(n-1), MaxBackoff)
	MaxBackoff    time.Duration // 0 = no cap
	MaxAttempts   int           // 0 = unlimited
}

var (
	ErrEmpty           = errors.New("jobq: no job ready")
	ErrNotFound        = errors.New("jobq: job not found")
	ErrLeaseLost       = errors.New("jobq: lease lost")
	ErrInvalidArgument = errors.New("jobq: invalid argument")
	ErrNotDead         = errors.New("jobq: job is not dead-lettered")
)

var errNotImplemented = errors.New("not implemented")

type Queue struct{}

// Open loads the queue from path, creating it if missing. path "" keeps it in memory only.
func Open(path string, clock Clock, cfg Config) (*Queue, error) { return nil, errNotImplemented }

func (q *Queue) Close() error { return errNotImplemented }

// Stage 1

func (q *Queue) Enqueue(payload []byte) (string, error) { return "", errNotImplemented }
func (q *Queue) Dequeue(workerID string) (Lease, error) { return Lease{}, errNotImplemented }
func (q *Queue) Ack(l Lease) error                      { return errNotImplemented }
func (q *Queue) Get(id string) (Job, error)             { return Job{}, errNotImplemented }

// Stage 2

func (q *Queue) Fail(l Lease, reason string) error { return errNotImplemented }

// Stage 3

func (q *Queue) Heartbeat(l Lease) error { return errNotImplemented }

// Stage 4

func (q *Queue) EnqueueWithKey(key string, payload []byte) (id string, created bool, err error) {
	return "", false, errNotImplemented
}
func (q *Queue) DeadLetters() []Job      { return nil }
func (q *Queue) Requeue(id string) error { return errNotImplemented }
