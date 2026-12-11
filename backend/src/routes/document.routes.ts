import { Router } from 'express';

import * as controller from '../controllers/document.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { uploadFile, uploadFiles } from '../middleware/upload.js';

export const documentRouter = Router();

documentRouter.use(authenticate);

documentRouter.get('/', controller.list);
documentRouter.post('/', uploadFiles, controller.upload);
documentRouter.get('/:documentId', controller.get);
documentRouter.delete('/:documentId', controller.remove);
documentRouter.post('/:documentId/versions', uploadFile, controller.replace);
documentRouter.get('/:documentId/versions/:versionId/file', controller.file);
documentRouter.post('/:documentId/versions/:versionId/retry', controller.retry);
