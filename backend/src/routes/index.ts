import { Router } from 'express';

import { authRouter } from './auth.routes.js';
import { chatRouter } from './chat.routes.js';
import { documentRouter } from './document.routes.js';
import { healthRouter } from './health.routes.js';

/** Every API route, mounted under /api in app.ts. */
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/documents', documentRouter);
apiRouter.use('/chats', chatRouter);
