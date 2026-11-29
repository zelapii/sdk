package zelai

import (
	"encoding/json"
	"net/http"
)

// Config configures the ZelAI client.
type Config struct {
	APIKey        string
	BaseURL       string
	HTTPClient    *http.Client
	DefaultHeader map[string]string
}

type ModelPricing struct {
	Input         float64 `json:"input,omitempty"`
	Output        float64 `json:"output,omitempty"`
	Cached        float64 `json:"cached,omitempty"`
	Reasoning     float64 `json:"reasoning,omitempty"`
	CacheCreation float64 `json:"cache_creation,omitempty"`
}

type Model struct {
	ID             string        `json:"id"`
	Object         string        `json:"object"`
	Created        int64         `json:"created,omitempty"`
	OwnedBy        string        `json:"owned_by,omitempty"`
	RequiresAPIKey bool          `json:"requires_api_key,omitempty"`
	Flagship       bool          `json:"flagship,omitempty"`
	Pricing        *ModelPricing `json:"pricing,omitempty"`
	ContextWindow  int           `json:"context_window,omitempty"`
}

type ModelList struct {
	Object string  `json:"object"`
	Data   []Model `json:"data"`
}

type ChatMessage struct {
	Role       string `json:"role"`
	Content    any    `json:"content,omitempty"`
	Name       string `json:"name,omitempty"`
	ToolCallID string `json:"tool_call_id,omitempty"`
	ToolCalls  []any  `json:"tool_calls,omitempty"`
}

func (m ChatMessage) ContentString() string {
	switch v := m.Content.(type) {
	case string:
		return v
	case nil:
		return ""
	default:
		b, _ := json.Marshal(v)
		return string(b)
	}
}

type ChatCompletionRequest struct {
	Model          string         `json:"model"`
	Messages       []ChatMessage  `json:"messages"`
	Stream         bool           `json:"stream,omitempty"`
	Temperature    *float64       `json:"temperature,omitempty"`
	TopP           *float64       `json:"top_p,omitempty"`
	MaxTokens      *int           `json:"max_tokens,omitempty"`
	Tools          []any          `json:"tools,omitempty"`
	ToolChoice     any            `json:"tool_choice,omitempty"`
	ResponseFormat any            `json:"response_format,omitempty"`
	Stop           any            `json:"stop,omitempty"`
	Extra          map[string]any `json:"-"`
}

func (r ChatCompletionRequest) MarshalJSON() ([]byte, error) {
	type alias ChatCompletionRequest
	m := map[string]any{}
	b, err := json.Marshal(alias(r))
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(b, &m); err != nil {
		return nil, err
	}
	for k, v := range r.Extra {
		m[k] = v
	}
	if !r.Stream {
		delete(m, "stream")
	}
	return json.Marshal(m)
}

type ChatCompletionChoice struct {
	Index        int         `json:"index"`
	Message      ChatMessage `json:"message,omitempty"`
	Delta        ChatMessage `json:"delta,omitempty"`
	FinishReason *string     `json:"finish_reason"`
	Logprobs     any         `json:"logprobs,omitempty"`
}

type ChatCompletion struct {
	ID      string                 `json:"id,omitempty"`
	Object  string                 `json:"object,omitempty"`
	Created int64                  `json:"created,omitempty"`
	Model   string                 `json:"model,omitempty"`
	Choices []ChatCompletionChoice `json:"choices"`
	Usage   map[string]any         `json:"usage,omitempty"`
}

type ChatCompletionChunk = ChatCompletion

type SystemOneQuestion struct {
	Type         string `json:"type"`
	Instructions string `json:"instructions"`
	Criteria     any    `json:"criteria"`
}

type SystemOneRequest struct {
	Model     string                       `json:"model"`
	State     string                       `json:"state"`
	Questions map[string]SystemOneQuestion `json:"questions"`
}

type ImageGenerationRequest struct {
	Model   string `json:"model"`
	Prompt  string `json:"prompt"`
	Size    string `json:"size,omitempty"`
	Quality string `json:"quality,omitempty"`
	N       int    `json:"n,omitempty"`
}

type ImageEditRequest struct {
	Model  string `json:"model"`
	Image  string `json:"image"`
	Prompt string `json:"prompt"`
}

type VideoGenerationRequest struct {
	Model    string `json:"model"`
	Prompt   string `json:"prompt"`
	Duration int    `json:"duration,omitempty"`
}

type AudioSpeechRequest struct {
	Model          string `json:"model"`
	Input          string `json:"input"`
	Voice          string `json:"voice"`
	ResponseFormat string `json:"response_format,omitempty"`
}

type AudioTranscriptionRequest struct {
	Model string `json:"model"`
	File  string `json:"file"`
}

type AudioTranslationRequest struct {
	Model string `json:"model"`
	File  string `json:"file"`
}
