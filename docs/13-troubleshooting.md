# 13 – Troubleshooting

## Namakku vandha problems

### npm romba slow

- **Enna aachu?** `npm view` 2 minutes thaandi timeout; packages install 10 minutes-ku mela aachu.
- **Reason:** Slow network-ah irukkalaam.
- **Solution:** Wait pannom, install success.

### npm audit: 3 high severity

- **Reason:** Prisma CLI use panra `effect` package-la oru ReDoS issue. 3 entries-um adhe issue.
- **Solution:** `npm audit fix --force` **run pannaadha** – Prisma 6-ku downgrade pannidum, namma code odaiyum. Idhu dev tool mattum; Prisma fix release pannum bodhu update pannuvom.

### Connection check useful-ah illa

- **Enna aachu?** Password thappu-nalum, host thappu-nalum `P2010` nu mattum vandhadhu.
- **Solution:** Script-a maathi `AuthenticationFailed` maadhiri reason kaata vechom.

### Prisma "Update available 8.0.0-rc"

- `rc` = release candidate, final illa. Ignore pannu.

### Next.js `package-lock.json` warning

- `C:\Users\sasikala`-la oru lock file irukku. Harmless.

## General

| Problem | Solution |
| --- | --- |
| `Port already in use` | Pazhaya terminal-la Ctrl+C |
| "Unable to reach the server" | Backend run aagudha paaru |
| CORS error | `CORS_ORIGINS`-la frontend URL irukka paaru |
| `.env` maathiyum effect illa | Server restart pannu |

PostgreSQL errors: [03](03-postgresql-prisma.md). Pinecone errors: [04](04-pinecone-setup.md).
