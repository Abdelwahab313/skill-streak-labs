package push

import (
	"testing"

	"skillstreak/api/internal/config"
)

func TestPushOffSender(t *testing.T) {
	if _, ok := New(config.Config{PushProvider: "off"}).(OffSender); !ok {
		t.Error("PUSH_PROVIDER=off does not select OffSender")
	}
	if e, ok := New(config.Config{ExpoAccessToken: "x"}).(ExpoSender); !ok || e.URL != ExpoURL || e.Token != "x" {
		t.Error("default is not Expo")
	}
}
