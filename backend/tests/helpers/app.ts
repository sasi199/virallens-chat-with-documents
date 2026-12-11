import request from 'supertest';
import { vi } from 'vitest';

import { createApp } from '../../src/app.js';
import { prisma } from '../../src/database/prisma.js';
import { processNextVersion } from '../../src/services/processing.service.js';
import type { LlmRequest } from '../../src/services/ai/llm.provider.js';
import type { DocumentView } from '../../src/services/document.service.js';
import type { MessageView } from '../../src/services/chat.service.js';

export const app = createApp();
export type Agent = ReturnType<typeof request.agent>;

/** Replaces the language model. Tests decide what it replies. */
export const generateJson = vi.fn<(request: LlmRequest) => Promise<string>>();

interface SentPassage {
  passage: number;
  document: string;
  page?: number;
  text: string;
}

/** The passages the model received in its latest request. */
export function sentPassages(): SentPassage[] {
  const user = generateJson.mock.lastCall?.[0].user ?? '{"passages":[]}';
  return (JSON.parse(user) as { passages: SentPassage[] }).passages;
}

/** A model that answers with the first passage containing the text, quoting it. */
export function answerWith(quote: string): void {
  generateJson.mockImplementation(async ({ user }) => {
    const { passages } = JSON.parse(user) as { passages: SentPassage[] };
    const found = passages.find(({ text }) => text.includes(quote));
    return JSON.stringify({
      answerable: found !== undefined,
      answer: found ? `The answer is ${quote} [${found.passage}].` : '',
      citations: found ? [{ passage: found.passage, quote }] : [],
    });
  });
}

export async function resetDatabase(): Promise<void> {
  await prisma.user.deleteMany();
}

export async function signUp(email: string): Promise<Agent> {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/register')
    .send({ name: 'Test', email, password: 'password123' })
    .expect(201);
  return agent;
}

export async function processAll(): Promise<void> {
  while (await processNextVersion());
}

export async function upload(
  agent: Agent,
  fileName: string,
  content: string | Buffer,
): Promise<DocumentView> {
  const res = await agent
    .post('/api/documents')
    .attach('files', Buffer.from(content), fileName)
    .expect(201);
  return res.body.data.documents[0] as DocumentView;
}

export async function uploadAndProcess(
  agent: Agent,
  fileName: string,
  content: string | Buffer,
): Promise<DocumentView> {
  const { id } = await upload(agent, fileName, content);
  await processAll();
  return getDocument(agent, id);
}

export async function getDocument(agent: Agent, id: string): Promise<DocumentView> {
  const res = await agent.get(`/api/documents/${id}`).expect(200);
  return res.body.data.document as DocumentView;
}

export async function startChat(agent: Agent, ...documentIds: string[]): Promise<string> {
  const res = await agent.post('/api/chats').send({ documentIds }).expect(201);
  return res.body.data.session.id as string;
}

export async function ask(agent: Agent, chatId: string, question: string): Promise<MessageView> {
  const res = await agent.post(`/api/chats/${chatId}/messages`).send({ question }).expect(201);
  return res.body.data.messages[1] as MessageView;
}

export async function getMessages(agent: Agent, chatId: string): Promise<MessageView[]> {
  const res = await agent.get(`/api/chats/${chatId}`).expect(200);
  return res.body.data.session.messages as MessageView[];
}
