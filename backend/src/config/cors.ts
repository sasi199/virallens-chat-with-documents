import type { CorsOptions } from 'cors';

import { env } from './env.js';

export const corsOptions: CorsOptions = {
  origin: env.corsOrigins,
  // The session cookie is sent cross-origin, from the frontend to the API.
  credentials: true,
};
