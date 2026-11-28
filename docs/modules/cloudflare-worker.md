# Cloudflare Worker adapter (`cloudflare/worker.mjs`)

The evaluated alternative to Vercel hosting (background and status: `cloudflare/README.md`). The Worker serves the Vite
build as static assets and runs the **same** API handlers as Vercel (`api/*.js`). Covered by
`tests/cloudflare-worker-test.mjs`. Nothing in the live deployment uses this file.

## Routing
`ROUTES` maps five paths to handlers: `/api/ask`, `/api/insights`, `/api/tools`, `/api/billing`, `/api/stripe-webhook`.
Every other path, including an unknown `/api/…` path, goes to `env.ASSETS.fetch(request)`. `wrangler.toml` sets
`run_worker_first = ["/api/*"]` so the Worker sees API paths before the static files.

Before a handler runs, each string in `env` (Worker secrets and variables) is copied into `process.env` unless that name
is already set, because the handlers read their configuration from `process.env`, as on Vercel.

## The request the handler sees
`nodeRequest` presents a fetch `Request` as the small Node request the handlers use:

| field | value |
|---|---|
| `method` | the request method |
| `url` | path plus query string, no origin |
| `headers` | a plain object with lower-cased names |
| `body` | always `undefined`: handlers read the stream themselves |
| `for await (const chunk of req)` | the body as `Buffer` chunks (nothing for a request without a body) |

The body is never parsed here. Stripe signature checks need the exact raw bytes.

## The response the handler writes
`runHandler(handler, request, url, ctx)` returns a promise of a `Response` backed by a `TransformStream`:

- `setHeader(name, value)` stores the value as a string (an array is joined with `, `); `getHeader(name)` reads it back.
- The `Response` is created, with the status and headers set so far, at the **first** of `flushHeaders()`, `write()` or
  `end()`. Headers set after that point are not sent. This is what lets server-sent events (Ask) stream.
- `write(chunk)` accepts a string or bytes. `end(chunk?)` writes the last chunk (if any) and closes the stream.
- `statusCode` defaults to 200 and is read when the `Response` is created.
- The handler's promise is passed to `ctx.waitUntil`, so a streamed answer keeps running after the response has started.

## When a handler fails
- Before anything was written: a `500` with `{"error":"server_error"}`.
- After the answer has started: the status and the text already sent stay as they are and the stream is closed.
- Only the error's name is logged (`[worker] handler failed: <Name>`), never its message, which could hold request data.
