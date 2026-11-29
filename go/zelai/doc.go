// Package zelai provides a Go client for the ZelAI OpenAI-compatible API.
//
// Basic usage:
//
//	client := zelai.NewClient(zelai.Config{APIKey: os.Getenv("ZELAI_API_KEY")})
//	resp, err := client.Chat.CreateCompletion(ctx, zelai.ChatCompletionRequest{...})
package zelai
