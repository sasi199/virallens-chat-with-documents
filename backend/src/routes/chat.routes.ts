import { Router } from 'express';

import * as controller from '../controllers/chat.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { questionLimiter } from '../middleware/rate-limit.js';

export const chatRouter = Router();

chatRouter.use(authenticate);

chatRouter.get('/', controller.list);
chatRouter.post('/', controller.create);
chatRouter.get('/:sessionId', controller.get);
chatRouter.patch('/:sessionId', controller.update);
chatRouter.delete('/:sessionId', controller.remove);
chatRouter.post('/:sessionId/messages', questionLimiter, controller.ask);
