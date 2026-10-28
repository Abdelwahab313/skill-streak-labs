package auth

import (
	"crypto"
	"crypto/hmac"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"strings"
	"time"
)

type header struct {
	Alg string `json:"alg"`
	Kid string `json:"kid"`
	Typ string `json:"typ"`
}

// Claims mirrors the payload the auth service puts in access tokens.
type Claims struct {
	Sub   string `json:"sub"`
	Email string `json:"email"`
	Role  string `json:"role"`
	Iss   string `json:"iss"`
	Aud   string `json:"aud"`
	Exp   int64  `json:"exp"`
	Iat   int64  `json:"iat"`
}

var (
	errMalformed  = errors.New("malformed token")
	errSignature  = errors.New("signature mismatch")
	errUnknownKID = errors.New("unknown key id")
	errExpired    = errors.New("token expired")
)

// KeySet holds the PEM-encoded public keys published by the auth service, by kid.
type KeySet map[string][]byte

type Verifier struct {
	Keys KeySet
	Now  func() time.Time
}

func NewVerifier(keys KeySet) *Verifier {
	return &Verifier{Keys: keys, Now: time.Now}
}

// Verify parses the token and checks signature and expiry. Claims are returned
// alongside the error so callers can log who the token claimed to be.
func (v *Verifier) Verify(token string) (*Claims, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return nil, errMalformed
	}
	var h header
	if err := decodeSegment(parts[0], &h); err != nil {
		return nil, errMalformed
	}
	var c Claims
	if err := decodeSegment(parts[1], &c); err != nil {
		return nil, errMalformed
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return nil, errMalformed
	}
	if err := v.checkSignature(h, parts[0]+"."+parts[1], sig); err != nil {
		return &c, err
	}
	if v.Now().Unix() > c.Exp {
		return &c, errExpired
	}
	return &c, nil
}

func (v *Verifier) checkSignature(h header, signingInput string, sig []byte) error {
	keyPEM, ok := v.Keys[h.Kid]
	if !ok {
		return errUnknownKID
	}
	switch h.Alg {
	case "RS256":
		pub, err := parseRSAPublicKey(keyPEM)
		if err != nil {
			return err
		}
		sum := sha256.Sum256([]byte(signingInput))
		if err := rsa.VerifyPKCS1v15(pub, crypto.SHA256, sum[:], sig); err != nil {
			return errSignature
		}
		return nil
	case "HS256":
		mac := hmac.New(sha256.New, keyPEM)
		mac.Write([]byte(signingInput))
		if !hmac.Equal(mac.Sum(nil), sig) {
			return errSignature
		}
		return nil
	}
	return errors.New("unsupported alg " + h.Alg)
}

func decodeSegment(seg string, dst any) error {
	b, err := base64.RawURLEncoding.DecodeString(seg)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, dst)
}

func parseRSAPublicKey(pemBytes []byte) (*rsa.PublicKey, error) {
	block, _ := pem.Decode(pemBytes)
	if block == nil {
		return nil, errors.New("no PEM block")
	}
	k, err := x509.ParsePKIXPublicKey(block.Bytes)
	if err != nil {
		return nil, err
	}
	pub, ok := k.(*rsa.PublicKey)
	if !ok {
		return nil, errors.New("not an RSA key")
	}
	return pub, nil
}
