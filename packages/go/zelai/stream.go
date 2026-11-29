package zelai

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
)

// ChatCompletionStream reads SSE chat completion chunks.
type ChatCompletionStream struct {
	resp    *http.Response
	reader  *bufio.Reader
	current ChatCompletionChunk
	err     error
	done    bool
}

func newChatCompletionStream(resp *http.Response) *ChatCompletionStream {
	return &ChatCompletionStream{resp: resp, reader: bufio.NewReader(resp.Body)}
}

// Next advances to the next chunk. It returns false at EOF or on error.
func (s *ChatCompletionStream) Next() bool {
	if s.done || s.err != nil {
		return false
	}
	for {
		event, err := s.readEvent()
		if err != nil {
			if err == io.EOF {
				s.done = true
				return false
			}
			s.err = fmt.Errorf("zelai: read stream: %w", err)
			return false
		}
		if event == "" {
			continue
		}
		if event == "[DONE]" {
			s.done = true
			return false
		}
		var chunk ChatCompletionChunk
		if err := json.Unmarshal([]byte(event), &chunk); err != nil {
			s.err = fmt.Errorf("zelai: decode stream chunk: %w", err)
			return false
		}
		s.current = chunk
		return true
	}
}

func (s *ChatCompletionStream) readEvent() (string, error) {
	var dataLines []string
	for {
		line, err := s.reader.ReadString('\n')
		if err != nil && err != io.EOF {
			return "", err
		}
		line = strings.TrimRight(line, "\r\n")

		if line == "" {
			if len(dataLines) > 0 {
				return strings.Join(dataLines, "\n"), nil
			}
			if err == io.EOF {
				return "", io.EOF
			}
			continue
		}
		if strings.HasPrefix(line, ":") {
			if err == io.EOF {
				if len(dataLines) > 0 {
					return strings.Join(dataLines, "\n"), nil
				}
				return "", io.EOF
			}
			continue
		}
		if strings.HasPrefix(line, "data:") {
			data := strings.TrimPrefix(line, "data:")
			data = strings.TrimPrefix(data, " ")
			dataLines = append(dataLines, data)
		}

		if err == io.EOF {
			if len(dataLines) > 0 {
				return strings.Join(dataLines, "\n"), nil
			}
			return "", io.EOF
		}
	}
}

// Chunk returns the current chunk.
func (s *ChatCompletionStream) Chunk() ChatCompletionChunk { return s.current }

// Err returns any stream error.
func (s *ChatCompletionStream) Err() error {
	if s.err == context.Canceled || s.err == context.DeadlineExceeded {
		return s.err
	}
	return s.err
}

// Close closes the underlying response body.
func (s *ChatCompletionStream) Close() error {
	if s.resp != nil && s.resp.Body != nil {
		return s.resp.Body.Close()
	}
	return nil
}

// Collect reads the remaining stream and concatenates assistant delta content.
func (s *ChatCompletionStream) Collect() (string, error) {
	var buf bytes.Buffer
	for s.Next() {
		chunk := s.Chunk()
		if len(chunk.Choices) > 0 {
			buf.WriteString(chunk.Choices[0].Delta.ContentString())
		}
	}
	if err := s.Err(); err != nil {
		_ = s.Close()
		return buf.String(), err
	}
	if err := s.Close(); err != nil {
		return buf.String(), fmt.Errorf("zelai: close stream: %w", err)
	}
	return buf.String(), nil
}
