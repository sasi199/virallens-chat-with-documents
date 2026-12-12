# 10 – Authentication and Security

## Ippo irukkuradhu

| Protection | Engu |
| --- | --- |
| Secrets `.env`-la mattum, Git ignore | `.gitignore` |
| CORS: allowed origins mattum | `config/cors.ts` |
| Vector search/delete-la userId filter | `vector.service.ts` |
| Document query-la userId check | `document.service.ts` |
| Internal error user-ku theriyaadhu | `error-handler.ts` |
| Connection check raw error print pannaadhu | `check-connections.ts` |

**Yen "403 Forbidden" illaama 404?** 403 kuduthaa "indha document irukku" nu attacker-ku theriyum. 404 na onnum theriyaadhu.

**Yen raw error print pannala?** Test-la paathom: password-la encode pannaadha `@` irundhaa, password-oda oru part-a host nu nenachu error message-la kaatudhu. Adhanaala error category mattum print pannurom.

## Pending

- Login/register. `User.passwordHash` field ready, code illa.
- File upload validation, rate limiting.

**Login varum varai public-ah deploy pannaadha.**

## Rules

- `.env`-a commit pannaadha; `.env.example`-la fake values mattum.
- Key leak aanaa udane rotate pannu (puthu key create, pazhayadha delete).
