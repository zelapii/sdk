package zelai

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
)

const DefaultBaseURL = "https://zelapi.eu.cc/v1"

// Client is the ZelAI API client.
type Client struct {
	apiKey        string
	baseURL       string
	httpClient    *http.Client
	defaultHeader map[string]string

	Models    *ModelsService
	Chat      *ChatService
	Responses *ResponsesService
	Messages  *MessagesService
	SystemOne *SystemOneService
	Images    *ImagesService
	Videos    *VideosService
	Audio     *AudioService
}

// NewClient creates a ZelAI client. Zero Config is valid for keyless/public requests.
func NewClient(cfg Config) *Client {
	baseURL := cfg.BaseURL
	if baseURL == "" {
		baseURL = DefaultBaseURL
	}
	baseURL = strings.TrimRight(baseURL, "/")

	apiKey := cfg.APIKey
	if apiKey == "" {
		apiKey = os.Getenv("ZELAI_API_KEY")
	}

	httpClient := &http.Client{}
	if cfg.HTTPClient != nil {
		// allow custom wrapper implementing Do(*http.Request)-like behavior via adapter is not needed;
		// Config.HTTPClient kept for future; prefer standard client through type assertion below.
		if hc, ok := any(cfg.HTTPClient).(*http.Client); ok {
			httpClient = hc
		}
	}

	c := &Client{
		apiKey:        apiKey,
		baseURL:       baseURL,
		httpClient:    httpClient,
		defaultHeader: cloneHeaders(cfg.DefaultHeader),
	}
	c.Models = &ModelsService{client: c}
	c.Chat = &ChatService{client: c}
	c.Responses = &ResponsesService{client: c}
	c.Messages = &MessagesService{client: c}
	c.SystemOne = &SystemOneService{client: c}
	c.Images = &ImagesService{client: c}
	c.Videos = &VideosService{client: c}
	c.Audio = &AudioService{client: c}
	return c
}

func cloneHeaders(in map[string]string) map[string]string {
	if len(in) == 0 {
		return map[string]string{}
	}
	out := make(map[string]string, len(in))
	for k, v := range in {
		out[k] = v
	}
	return out
}

func (c *Client) newRequest(ctx context.Context, method, path string, body any) (*http.Request, error) {
	if !strings.HasPrefix(path, "/") {
		path = "/" + path
	}
	var bodyReader io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return nil, fmt.Errorf("zelai: marshal request: %w", err)
		}
		bodyReader = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, bodyReader)
	if err != nil {
		return nil, fmt.Errorf("zelai: create request: %w", err)
	}
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if c.apiKey != "" {
		req.Header.Set("Authorization", "Bearer "+c.apiKey)
	}
	for k, v := range c.defaultHeader {
		req.Header.Set(k, v)
	}
	return req, nil
}

func (c *Client) doJSON(ctx context.Context, method, path string, body any, out any) error {
	req, err := c.newRequest(ctx, method, path, body)
	if err != nil {
		return err
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("zelai: request failed: %w", err)
	}
	defer resp.Body.Close()
	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return fmt.Errorf("zelai: read response: %w", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return parseAPIError(resp.StatusCode, resp.Header, respBody)
	}
	if out == nil || len(respBody) == 0 {
		return nil
	}
	if err := json.Unmarshal(respBody, out); err != nil {
		return fmt.Errorf("zelai: decode response: %w", err)
	}
	return nil
}

func (c *Client) doRaw(ctx context.Context, method, path string, body any) (*http.Response, error) {
	req, err := c.newRequest(ctx, method, path, body)
	if err != nil {
		return nil, err
	}
	resp, err := c.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("zelai: request failed: %w", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		defer resp.Body.Close()
		respBody, readErr := io.ReadAll(resp.Body)
		if readErr != nil {
			return nil, fmt.Errorf("zelai: read error response: %w", readErr)
		}
		return nil, parseAPIError(resp.StatusCode, resp.Header, respBody)
	}
	return resp, nil
}

// ModelsService handles /v1/models.
type ModelsService struct{ client *Client }

func (s *ModelsService) List(ctx context.Context) (*ModelList, error) {
	var out ModelList
	if err := s.client.doJSON(ctx, http.MethodGet, "/models", nil, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

func (s *ModelsService) Retrieve(ctx context.Context, model string) (*Model, error) {
	var out Model
	if err := s.client.doJSON(ctx, http.MethodGet, "/models/"+model, nil, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// ChatService handles /v1/chat/completions.
type ChatService struct{ client *Client }

func (s *ChatService) CreateCompletion(ctx context.Context, req ChatCompletionRequest) (*ChatCompletion, error) {
	req.Stream = false
	var out ChatCompletion
	if err := s.client.doJSON(ctx, http.MethodPost, "/chat/completions", req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

func (s *ChatService) CreateCompletionStream(ctx context.Context, req ChatCompletionRequest) (*ChatCompletionStream, error) {
	req.Stream = true
	httpReq, err := s.client.newRequest(ctx, http.MethodPost, "/chat/completions", req)
	if err != nil {
		return nil, err
	}
	httpReq.Header.Set("Accept", "text/event-stream")
	resp, err := s.client.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("zelai: request failed: %w", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		defer resp.Body.Close()
		body, readErr := io.ReadAll(resp.Body)
		if readErr != nil {
			return nil, fmt.Errorf("zelai: read error response: %w", readErr)
		}
		return nil, parseAPIError(resp.StatusCode, resp.Header, body)
	}
	return newChatCompletionStream(resp), nil
}

// ResponsesService handles /v1/responses.
type ResponsesService struct{ client *Client }

func (s *ResponsesService) Create(ctx context.Context, req map[string]any) (map[string]any, error) {
	var out map[string]any
	if err := s.client.doJSON(ctx, http.MethodPost, "/responses", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}

// MessagesService handles /v1/messages.
type MessagesService struct{ client *Client }

func (s *MessagesService) Create(ctx context.Context, req map[string]any) (map[string]any, error) {
	var out map[string]any
	if err := s.client.doJSON(ctx, http.MethodPost, "/messages", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}

// SystemOneService handles /v1/systemone.
type SystemOneService struct{ client *Client }

func (s *SystemOneService) Create(ctx context.Context, req SystemOneRequest) (map[string]any, error) {
	var out map[string]any
	if err := s.client.doJSON(ctx, http.MethodPost, "/systemone", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}

// ImagesService handles image endpoints.
type ImagesService struct{ client *Client }

func (s *ImagesService) Generate(ctx context.Context, req ImageGenerationRequest) (map[string]any, error) {
	var out map[string]any
	if err := s.client.doJSON(ctx, http.MethodPost, "/images/generations", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (s *ImagesService) Edit(ctx context.Context, req ImageEditRequest) (map[string]any, error) {
	var out map[string]any
	if err := s.client.doJSON(ctx, http.MethodPost, "/images/edits", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}

// VideosService handles video endpoints.
type VideosService struct{ client *Client }

func (s *VideosService) Generate(ctx context.Context, req VideoGenerationRequest) (map[string]any, error) {
	var out map[string]any
	if err := s.client.doJSON(ctx, http.MethodPost, "/videos/generations", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}

// AudioService handles audio endpoints.
type AudioService struct{ client *Client }

func (s *AudioService) Speech(ctx context.Context, req AudioSpeechRequest) ([]byte, error) {
	resp, err := s.client.doRaw(ctx, http.MethodPost, "/audio/speech", req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	return io.ReadAll(resp.Body)
}

func (s *AudioService) Transcription(ctx context.Context, req AudioTranscriptionRequest) (map[string]any, error) {
	var out map[string]any
	if err := s.client.doJSON(ctx, http.MethodPost, "/audio/transcriptions", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (s *AudioService) Translation(ctx context.Context, req AudioTranslationRequest) (map[string]any, error) {
	var out map[string]any
	if err := s.client.doJSON(ctx, http.MethodPost, "/audio/translations", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}
