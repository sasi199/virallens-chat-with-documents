import type { Request, Response } from 'express';
import { z } from 'zod';

import { currentUser } from '../middleware/authenticate.js';
import * as chat from '../services/chat.service.js';
import type { ApiResponse } from '../types/api.js';
import { validate } from '../utils/validate.js';

const sessionParams = z.object({ sessionId: z.uuid('Invalid chat ID') });

const documentsSchema = z.object({
  documentIds: z
    .array(z.uuid('Invalid document ID'), 'Select at least one document')
    .min(1, 'Select at least one document')
    .max(20, 'Select up to 20 documents'),
});

const questionSchema = z.object({
  question: z
    .string('Enter a question')
    .trim()
    .min(1, 'Enter a question')
    .max(2000, 'Questions can be up to 2,000 characters'),
});

type SessionResponse = Response<ApiResponse<{ session: chat.SessionView }>>;

export async function list(
  req: Request,
  res: Response<ApiResponse<{ sessions: chat.SessionView[] }>>,
): Promise<void> {
  const sessions = await chat.listSessions(currentUser(req).id);
  res.json({ success: true, data: { sessions } });
}

export async function create(req: Request, res: SessionResponse): Promise<void> {
  const { documentIds } = validate(documentsSchema, req.body);
  const session = await chat.createSession(currentUser(req).id, documentIds);
  res.status(201).json({ success: true, data: { session } });
}

export async function get(req: Request, res: SessionResponse): Promise<void> {
  const { sessionId } = validate(sessionParams, req.params);
  const session = await chat.getSession(currentUser(req).id, sessionId);
  res.json({ success: true, data: { session } });
}

export async function update(req: Request, res: SessionResponse): Promise<void> {
  const { sessionId } = validate(sessionParams, req.params);
  const { documentIds } = validate(documentsSchema, req.body);
  const session = await chat.updateSession(currentUser(req).id, sessionId, documentIds);
  res.json({ success: true, data: { session } });
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { sessionId } = validate(sessionParams, req.params);
  await chat.deleteSession(currentUser(req).id, sessionId);
  res.status(204).end();
}

export async function ask(
  req: Request,
  res: Response<ApiResponse<{ messages: chat.MessageView[] }>>,
): Promise<void> {
  const { sessionId } = validate(sessionParams, req.params);
  const { question } = validate(questionSchema, req.body);
  const messages = await chat.ask(currentUser(req).id, sessionId, question);
  res.status(201).json({ success: true, data: { messages } });
}
