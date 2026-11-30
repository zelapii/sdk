# ZelAI Docs (Ringkasan)

> Dirangkum dari dokumentasi publik ZelAI pada 2026-11-30.

## Sumber

- https://zelapi.eu.cc/docs (SPA; konten diekstrak dari bundle `/assets/index-BGnNLH5k.js`)
- https://zelapi.eu.cc/llms.txt
- https://zelapi.eu.cc/v1/models (katalog live)
- https://zelapi.eu.cc/api/status
- Help Center: `/help`, `/help/getting-started/*`, `/help/billing/*`, `/help/api/*`
- Legal/Info: `/legal/sla`, `/legal/terms`, `/legal/privacy`, `/legal/dpa`, `/legal/security`, `/legal/about`
- Changelog: `/changelog`

## Ringkasan

ZelAI Gateway adalah endpoint **OpenAI-compatible** tunggal untuk banyak model dari beberapa upstream provider. Klien OpenAI-compatible dapat digunakan dengan mengganti `base_url` dan nama model.

| Item | Nilai |
|---|---|
| Base URL | `https://zelapi.eu.cc/v1` |
| Status | `https://zelapi.eu.cc/api/status` |
| Katalog model | `GET /v1/models` |
| Kompatibilitas | OpenAI-compatible; juga ada route Anthropic-shaped `/v1/messages` |

## Quickstart

```bash
pip install openai
```

```bash
curl https://zelapi.eu.cc/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"deepseek-v4.1-flash-free","messages":[{"role":"user","content":"Hello"}]}'
```

```bash
curl https://zelapi.eu.cc/v1/chat/completions \
  -H "Authorization: Bearer $ZELAPI_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4.1-mini","messages":[{"role":"user","content":"Hello from ZelAPI"}]}'
```

Catatan:
- Untuk model keyless, `api_key` bisa placeholder apa saja (tidak dicek).
- Streaming: set `stream: true`; respons SSE (`data: ...`, diakhiri `data: [DONE]`).
- Ganti model cukup ubah field `model`.

## Authentication

- **Keyless models**: tidak butuh key/akun; bearer token apa saja/none diabaikan. Ditandai `requires_api_key: false`.
- **Metered models**: butuh ZelAI key; ditandai `requires_api_key: true`. Tanpa key: `401 api_key_required`.
- **Membuat key**: gratis di console/login, tanpa kartu.
- **Format header**: `Authorization: Bearer zelai_...`
- Key dipakai untuk identitas/rate limit/usage. Memiliki permission preset (`full`/`free`/`paid`) dan expiry opsional; key expired langsung ditolak saat dicek per request.

## Endpoints

| Method | Path | Deskripsi |
|---|---|---|
| GET | `/v1/models` | Katalog live; context window, pricing (metered), `requires_api_key`. |
| POST | `/v1/chat/completions` | Chat completions OpenAI shape; streaming didukung. |
| POST | `/v1/responses` | Responses API shape; model/auth rules sama. |
| POST | `/v1/messages` | Anthropic-shaped messages. |
| POST | `/v1/systemone` | Decision/System One; jawaban terstruktur per pertanyaan. |
| POST | `/v1/images/generations` | Image generation; butuh ZelAI key. |
| POST | `/v1/images/edits` | Image edit; butuh ZelAI key. |
| POST | `/v1/videos/generations` | Video generation; butuh ZelAI key. |
| POST | `/v1/audio/speech` | Text-to-speech; butuh ZelAI key. |
| POST | `/v1/audio/transcriptions` | Speech-to-text; butuh ZelAI key. |
| POST | `/v1/audio/translations` | Audio translation ke English; butuh ZelAI key. |

### System One

- Endpoint: `POST /v1/systemone`
- Input: `model`, `state`, `questions`
- Tipe pertanyaan: `noul` (yes/no probability), `choice` (satu dari set), `score` (rubrik 0..N).
- Model decision-shaped: `typesafe/*` / `jev-*`.
- Status docs: placeholder `501 systemone_upstream_not_configured` untuk request well-formed; `401` tanpa key; `400` malformed dengan `code` stabil.

### Media/Audio

- **Images generations**: response `{ "created": ..., "data": [{ "b64_json": "..." }] }`. Dilayani de24 relay untuk `z-image-turbo`, `pollinations`, `redcraft`; model lain bisa `501 image_upstream_not_configured`. Field chat (`messages`, `stream`) ditolak `400 chat_on_media_endpoint`.
- **Images edits/videos/audio**: beberapa route masih placeholder `501 *_upstream_not_configured` sampai upstream dikonfigurasi; validasi request shape tetap dilakukan.

## Streaming

- Tambahkan `"stream": true` ke request chat.
- Format SSE OpenAI delta chunks:

```sse
data: {"id":"...","choices":[{"delta":{"content":"Hello"}}]}

data: [DONE]
```

- Non-streaming: omit `stream` atau set `false`; gateway mengembalikan satu JSON object.

## Errors

Bentuk error OpenAI:

```json
{
  "error": {
    "type": "invalid_request_error",
    "code": "api_key_required",
    "message": "...",
    "api_key_url": "https://zelapi.eu.cc/login"
  }
}
```

| Status | Code | Arti |
|---:|---|---|
| 400 | `invalid_request_error` | Body request buruk. |
| 401 | `api_key_required` | Model metered tanpa key; bisa ada `api_key_url`. |
| 401 | `invalid_api_key` | Key tidak dikenal, disabled, atau expired. |
| 402 | `insufficient_credit` | Model metered, saldo kosong. |
| 403 | `model_not_allowed` | Preset key melarang model. |
| 403 | `region` | Model geo-blocked dari colo. |
| 429 | `rate_limit_exceeded` | Per-key RPM exceeded. |
| 429 | `FreeUsageLimitError` | Upstream free-tier window. |
| 410 | `ModelDeprecated` | Model retired; lihat `metadata.replacement`. |
| 503 | `cloud_not_configured` | Cloud tools tidak tersedia. |

Hormati `Retry-After` pada respons 429.

## Rate Limits

- **Free models**: 10 req/menit per (client × model), window menit tetap.
- **Per key**: default 60 req/menit; limit bisa custom (0 = default). Counter milik key, survive restart.
- **Burst guards**:

| Scope | Limit | Window | Catatan |
|---|---:|---|---|
| Address | 7000 | per menit | Runaway-loop guard. |
| Process | 100M | per jam | Backstop. |
| Free models | 10 | per menit | Per (client × model). |
| Metered | 60 | per menit | Per API key, default. |

- **Headers**: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
- Gunakan backoff; hormati `Retry-After`. Jangan membuat key paralel untuk menghindari limit.

## Models

- Baca `GET /v1/models` saat runtime; katalog berubah.
- `requires_api_key` membedakan free/gated. Gated dibill dari credits.
- Pricing metered dalam rupiah per 1M token: `input`, `output`, `cached`, `reasoning`, `cache_creation`.
- Deprecation: model retired jawab `410 ModelDeprecated` dengan `metadata.replacement`.
- Geo-blocking per model, bukan per colo; rotasi model.

## Credit

- Credit disimpan sebagai integer micro-rupiah.
- Gate: balance > 0 sebelum request metered; charge dihitung dari token terukur setelah respons selesai.
- Grant: Rp50.000 per rolling 30 hari, diterapkan saat penggunaan. Plan berbayar (Basic/Pro/Ultra) dapat daily plan grant.
- Rate card per model: input/output/cached/reasoning/cache_creation. Cached prompt = 1/10 input; reasoning billed at output rates.
- Ledger: `credit_ledger` (grant, plan, spend, adjust); lihat via `GET /api/credit` (session) atau console dashboard.

## Cloud Files

- Tools gateway-executed: `cloud_list`, `cloud_read`, `cloud_write`, `cloud_delete`; max rounds `CLOUD_TOOL_MAX_ROUNDS`.
- Kuota 512 MB/akun, enforced Postgres index + advisory locks.
- Path safety: path membawa account id; validasi nama; kuota di-reserve sebelum upload, dilepas saat gagal.
- Enablement: butuh ZelAI key meski model keyless. HTTP surface: `/api/cloud` (session), `/v1/cloud` (key).

## Observasi Live (snapshot)

- `/v1/models` saat dicek mengembalikan katalog besar; entri yang terlihat memiliki `requires_api_key: true`. Snapshot dapat berubah.
- `/api/status` saat dicek: `operational`, service `zelai-gateway`.

## Legal / Help / Changelog

- **SLA**: target 99% monthly availability untuk gateway publik, dengan pengecualian maintenance/force majeure/upstream/keyless quota tertentu.
- **Terms/Privacy/DPA/Security/About**: tersedia di `/legal/*`.
- **Help Center**: panduan account, API key, first request, credits/plans, payment issues, OpenAI-compatible SDK, model availability, rate limits.
- **Changelog**: `/changelog` untuk perubahan produk/model/upstream.
