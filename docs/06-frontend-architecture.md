# 06 – Frontend Architecture

| Folder (`frontend/src/`) | Velai |
| --- | --- |
| `app/` | Pages. `app/page.tsx` = `/` |
| `components/ui/` | Reusable: Button, Card |
| `components/layout/` | Header |
| `features/` | Oru feature-oda components |
| `services/` | API calls. Oru resource-ku oru file |
| `lib/api/` | `fetch` inga mattum dhaan |
| `config/`, `types/` | Env, types |

## Frontend -> backend flow (ippo work aagura example)

```text
ApiStatus component (features/health)
  -> getHealth()          services/health.service.ts
  -> apiClient.get()      lib/api/client.ts
  -> fetch http://localhost:5000/api/health
  -> { success, data }    data mattum component-ku varum
```

## Server vs client component

Next.js-la component default-ah **server**-la run aagum. `useState`, `useEffect`, click events venumna file top-la `"use client"` podanum.

## Env warning

`NEXT_PUBLIC_` variable browser-la ellarukkum theriyum. **Secret poda koodaadhu.**

Database phase-la frontend-la endha change-um illa.
