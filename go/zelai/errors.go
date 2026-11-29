package zelai

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
)

// APIError represents an error returned by the ZelAI API.
type APIError struct {
	StatusCode int
	Type       string
	Code       string
	Message    string
	APIKeyURL  string
	RetryAfter int
	Details    map[string]any
	Headers    http.Header
	Body       []byte
}

func (e *APIError) Error() string {
	if e.Message != "" {
		if e.Code != "" {
			return fmt.Sprintf("zelai: %s (%d %s)", e.Message, e.StatusCode, e.Code)
		}
		return fmt.Sprintf("zelai: %s (%d)", e.Message, e.StatusCode)
	}
	return fmt.Sprintf("zelai: request failed with status %d", e.StatusCode)
}

type apiErrorEnvelope struct {
	Error struct {
		Type       string         `json:"type"`
		Code       string         `json:"code"`
		Message    string         `json:"message"`
		APIKeyURL  string         `json:"api_key_url"`
		RetryAfter any            `json:"retry_after"`
		Details    map[string]any `json:"details"`
	} `json:"error"`
}

func parseAPIError(status int, headers http.Header, body []byte) error {
	apiErr := &APIError{StatusCode: status, Headers: headers, Body: body}
	var env apiErrorEnvelope
	if json.Unmarshal(body, &env) == nil && (env.Error.Message != "" || env.Error.Code != "" || env.Error.Type != "") {
		apiErr.Type = env.Error.Type
		apiErr.Code = env.Error.Code
		apiErr.Message = env.Error.Message
		apiErr.APIKeyURL = env.Error.APIKeyURL
		apiErr.Details = env.Error.Details
		apiErr.RetryAfter = parseRetryAfter(env.Error.RetryAfter, headers.Get("Retry-After"))
	} else {
		apiErr.RetryAfter = parseRetryAfter(nil, headers.Get("Retry-After"))
		if len(body) > 0 {
			apiErr.Message = string(body)
		}
	}
	if apiErr.Message == "" {
		apiErr.Message = http.StatusText(status)
	}
	return apiErr
}

func parseRetryAfter(v any, header string) int {
	switch n := v.(type) {
	case float64:
		return int(n)
	case int:
		return n
	case string:
		if i, err := strconv.Atoi(n); err == nil {
			return i
		}
	}
	if header != "" {
		if i, err := strconv.Atoi(header); err == nil {
			return i
		}
	}
	return 0
}
