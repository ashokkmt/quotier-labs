package wails

import "context"

// StartHandlers initializes native contexts without exposing lifecycle calls to JS.
func StartHandlers(ctx context.Context, handlers ...interface{ startup(context.Context) }) {
	for _, handler := range handlers {
		handler.startup(ctx)
	}
}
