# ZelAI Go SDK

Go SDK sederhana untuk [ZelAI](https://zelapi.eu.cc) OpenAI-compatible API.

## Install

```bash
go get github.com/zelai/zelai-sdk-go/zelai
```

> Sesuaikan module path dengan lokasi repo Anda. Jika SDK ini berada di dalam monorepo, gunakan `replace` atau module path yang sesuai.

## Quickstart

```go
package main

import (
	"context"
	"fmt"
	"os"

	"github.com/zelai/zelai-sdk-go/zelai"
)

func main() {
	client := zelai.NewClient(zelai.Config{
		APIKey: os.Getenv("ZELAI_API_KEY"), // opsional untuk model keyless
	})

	resp, err := client.Chat.CreateCompletion(context.Background(), zelai.ChatCompletionRequest{
		Model: "deepseek-v4.1-flash-free",
		Messages: []zelai.ChatMessage{
			{Role: "user", Content: "Halo dari ZelAI"},
		},
	})
	if err != nil {
		panic(err)
	}

	fmt.Println(resp.Choices[0].Message.ContentString())
}
```

## Streaming

```go
stream, err := client.Chat.CreateCompletionStream(ctx, zelai.ChatCompletionRequest{
	Model: "deepseek-v4.1-flash-free",
	Messages: []zelai.ChatMessage{{Role: "user", Content: "Cerita pendek"}},
	Stream: true,
})
if err != nil { panic(err) }
defer stream.Close()

for stream.Next() {
	chunk := stream.Chunk()
	fmt.Print(chunk.Choices[0].Delta.ContentString())
}
if err := stream.Err(); err != nil { panic(err) }
```

## Models

```go
models, err := client.Models.List(ctx)
model, err := client.Models.Retrieve(ctx, "deepseek-v4.1-flash-free")
```

## Error Handling

```go
resp, err := client.Chat.CreateCompletion(ctx, req)
if err != nil {
	var apiErr *zelai.APIError
	if errors.As(err, &apiErr) {
		fmt.Println(apiErr.StatusCode, apiErr.Code, apiErr.APIKeyURL, apiErr.RetryAfter)
	}
}
```
