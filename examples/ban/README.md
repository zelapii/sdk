# Ban / Security Examples

Use `BanManager` for IP/account/API key bans, rate limits, and IP-account binding.

## Files

- `basic-ban.mjs` - Manual ban and check
- `rate-limit.mjs` - Login rate limit that escalates to a ban

## Run

```bash
npm run build
node examples/ban/basic-ban.mjs
node examples/ban/rate-limit.mjs
```

## Production note

`MemoryBanStore` is in-memory only. Implement `BanStore` with KV/Redis/D1/Durable Object for production.
