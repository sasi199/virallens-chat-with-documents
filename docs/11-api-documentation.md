# 11 – API Documentation

Base URL: `http://localhost:5000/api`

## Response format

```json
{ "success": true, "data": {} }
```

```json
{ "success": false, "error": { "code": "NOT_FOUND", "message": "Cannot GET /api/nope" } }
```

## GET /api/health

Server run aagudha nu check pannum. Database-a check **pannaadhu**; adhukku `npm run check:connections`.

```bash
curl http://localhost:5000/api/health
```

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "environment": "development",
    "uptimeSeconds": 80,
    "timestamp": "2026-12-11T08:08:57.181Z"
  }
}
```

## Error codes

| Status | Code | Reason |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | Thappaana JSON |
| 404 | `NOT_FOUND` | URL illa |
| 500 | `INTERNAL_SERVER_ERROR` | Server error |

Services-la ready, aana innum endha API-um use pannala: `DOCUMENT_NOT_FOUND` (404), `VECTOR_STORE_ERROR` (502), `VECTOR_STORE_NOT_CONFIGURED` (503).

## Pending

Auth, document, chat APIs.
