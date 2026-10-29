package payments

import "testing"

func TestStage1_HappyPath(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	pay := mustCreate(t, p, 1000)
	if pay.Status != StatusCreated || pay.ID == "" {
		t.Fatalf("Create = %+v, want created with an ID", pay)
	}
	pay = mustStep(t, "Authorize")(p.Authorize(pay.ID))
	if pay.Status != StatusAuthorized {
		t.Fatalf("status = %q, want authorized", pay.Status)
	}
	pay = mustStep(t, "Capture")(p.Capture(pay.ID))
	if pay.Status != StatusCaptured || pay.Captured != 1000 {
		t.Fatalf("after capture %+v, want captured 1000", pay)
	}
	pay = mustStep(t, "Refund 300")(p.Refund(pay.ID, 300))
	if pay.Status != StatusCaptured || pay.Refunded != 300 {
		t.Fatalf("after partial refund %+v, want captured with 300 refunded", pay)
	}
	pay = mustStep(t, "Refund 700")(p.Refund(pay.ID, 700))
	if pay.Status != StatusRefunded || pay.Refunded != 1000 {
		t.Fatalf("after full refund %+v, want refunded 1000", pay)
	}
	if got := mustGet(t, p, pay.ID); got != pay {
		t.Fatalf("Get = %+v, want %+v", got, pay)
	}
	_, err := p.Refund(pay.ID, 1)
	wantErr(t, err, ErrInvalidTransition)
	if got := mustGet(t, p, pay.ID); got != pay {
		t.Fatalf("after rejected refund Get = %+v, want %+v", got, pay)
	}
}

func TestStage1_VoidAndFail(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	a := mustCreate(t, p, 500)
	mustStep(t, "Authorize")(p.Authorize(a.ID))
	if v := mustStep(t, "Void")(p.Void(a.ID)); v.Status != StatusVoided {
		t.Fatalf("status = %q, want voided", v.Status)
	}
	b := mustCreate(t, p, 500)
	if f := mustStep(t, "Fail")(p.Fail(b.ID)); f.Status != StatusFailed {
		t.Fatalf("status = %q, want failed", f.Status)
	}
}

func TestStage1_IllegalTransitionsRejected(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	created := mustCreate(t, p, 100)
	authorized := mustCreate(t, p, 100)
	mustStep(t, "Authorize")(p.Authorize(authorized.ID))
	captured := mustCreate(t, p, 100)
	mustStep(t, "Authorize")(p.Authorize(captured.ID))
	mustStep(t, "Capture")(p.Capture(captured.ID))
	voided := mustCreate(t, p, 100)
	mustStep(t, "Authorize")(p.Authorize(voided.ID))
	mustStep(t, "Void")(p.Void(voided.ID))
	failed := mustCreate(t, p, 100)
	mustStep(t, "Fail")(p.Fail(failed.ID))

	cases := []struct {
		name string
		do   func() (Payment, error)
	}{
		{"capture created", func() (Payment, error) { return p.Capture(created.ID) }},
		{"void created", func() (Payment, error) { return p.Void(created.ID) }},
		{"refund created", func() (Payment, error) { return p.Refund(created.ID, 1) }},
		{"authorize twice", func() (Payment, error) { return p.Authorize(authorized.ID) }},
		{"refund authorized", func() (Payment, error) { return p.Refund(authorized.ID, 1) }},
		{"fail authorized", func() (Payment, error) { return p.Fail(authorized.ID) }},
		{"void captured", func() (Payment, error) { return p.Void(captured.ID) }},
		{"capture twice", func() (Payment, error) { return p.Capture(captured.ID) }},
		{"capture voided", func() (Payment, error) { return p.Capture(voided.ID) }},
		{"authorize failed", func() (Payment, error) { return p.Authorize(failed.ID) }},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			_, err := c.do()
			wantErr(t, err, ErrInvalidTransition)
		})
	}
	if got := mustGet(t, p, captured.ID); got.Status != StatusCaptured || got.Captured != 100 {
		t.Fatalf("captured payment changed by rejected calls: %+v", got)
	}
}

func TestStage1_RefundBounded(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	pay := mustCreate(t, p, 1000)
	mustStep(t, "Authorize")(p.Authorize(pay.ID))
	mustStep(t, "Capture")(p.Capture(pay.ID))
	_, err := p.Refund(pay.ID, 1001)
	wantErr(t, err, ErrRefundExceedsCapture)
	mustStep(t, "Refund 600")(p.Refund(pay.ID, 600))
	_, err = p.Refund(pay.ID, 401)
	wantErr(t, err, ErrRefundExceedsCapture)
	_, err = p.Refund(pay.ID, 0)
	wantErr(t, err, ErrInvalidAmount)
	if got := mustGet(t, p, pay.ID); got.Refunded != 600 || got.Status != StatusCaptured {
		t.Fatalf("after rejected refunds %+v, want 600 refunded, still captured", got)
	}
}

func TestStage1_Validation(t *testing.T) {
	p := New(newFakePSP(nil), Config{})
	_, err := p.Create("m1", 0, "USD")
	wantErr(t, err, ErrInvalidAmount)
	_, err = p.Create("", 100, "USD")
	wantErr(t, err, ErrInvalidArgument)
	_, err = p.Create("m1", 100, "")
	wantErr(t, err, ErrInvalidArgument)
	_, err = p.Get("nope")
	wantErr(t, err, ErrNotFound)
	_, err = p.Authorize("nope")
	wantErr(t, err, ErrNotFound)
}
