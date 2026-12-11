import { prisma } from '../database/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/app-error.js';
import { documentNotFound } from './document.service.js';
import { answerQuestion } from './rag.service.js';

const TITLE_LENGTH = 80;

const sessionInclude = {
  documents: { include: { document: { select: { id: true, title: true } } } },
} as const satisfies Prisma.ChatSessionInclude;

const messageInclude = {
  citations: {
    orderBy: { marker: 'asc' },
    include: {
      document: { select: { title: true } },
      version: { select: { versionNumber: true, mimeType: true } },
    },
  },
} as const satisfies Prisma.ChatMessageInclude;

type SessionRow = Prisma.ChatSessionGetPayload<{ include: typeof sessionInclude }>;
type MessageRow = Prisma.ChatMessageGetPayload<{ include: typeof messageInclude }>;

export interface SessionView {
  id: string;
  title: string | null;
  createdAt: Date;
  updatedAt: Date;
  documents: { id: string; title: string }[];
}

export interface CitationView {
  marker: number;
  documentId: string;
  versionId: string;
  documentTitle: string;
  versionNumber: number;
  mimeType: string;
  pageNumber: number | null;
  /** Counted from 1, for formats without pages. */
  passageNumber: number;
  quote: string;
}

export interface MessageView {
  id: string;
  role: 'USER' | 'ASSISTANT';
  /** "not_found" and "removed" mark assistant messages that are not answers. */
  kind: 'question' | 'answer' | 'not_found' | 'removed';
  content: string;
  createdAt: Date;
  citations: CitationView[];
}

function toSessionView({ id, title, createdAt, updatedAt, documents }: SessionRow): SessionView {
  return { id, title, createdAt, updatedAt, documents: documents.map((row) => row.document) };
}

function messageKind({ role, redactedAt, citations }: MessageRow): MessageView['kind'] {
  if (role === 'USER') return 'question';
  if (redactedAt) return 'removed';
  return citations.length > 0 ? 'answer' : 'not_found';
}

function toMessageView(message: MessageRow): MessageView {
  return {
    id: message.id,
    role: message.role,
    kind: messageKind(message),
    content: message.content,
    createdAt: message.createdAt,
    citations: message.citations.map((citation) => ({
      marker: citation.marker,
      documentId: citation.documentId,
      versionId: citation.versionId,
      documentTitle: citation.document.title,
      versionNumber: citation.version.versionNumber,
      mimeType: citation.version.mimeType,
      pageNumber: citation.pageNumber,
      passageNumber: citation.chunkIndex + 1,
      quote: citation.quote,
    })),
  };
}

function sessionNotFound(): AppError {
  return new AppError(404, 'CHAT_NOT_FOUND', 'Chat not found');
}

async function findSession(userId: string, sessionId: string): Promise<SessionRow> {
  const session = await prisma.chatSession.findFirst({
    where: { id: sessionId, userId },
    include: sessionInclude,
  });
  if (!session) throw sessionNotFound();
  return session;
}

async function assertOwnsDocuments(userId: string, documentIds: string[]): Promise<void> {
  const owned = await prisma.document.count({
    where: { id: { in: documentIds }, userId, deletedAt: null },
  });
  if (owned !== new Set(documentIds).size) throw documentNotFound();
}

const toDocumentRows = (documentIds: string[]): { documentId: string }[] =>
  [...new Set(documentIds)].map((documentId) => ({ documentId }));

export async function createSession(userId: string, documentIds: string[]): Promise<SessionView> {
  await assertOwnsDocuments(userId, documentIds);
  const session = await prisma.chatSession.create({
    data: { userId, documents: { create: toDocumentRows(documentIds) } },
    include: sessionInclude,
  });
  return toSessionView(session);
}

export async function listSessions(userId: string): Promise<SessionView[]> {
  const sessions = await prisma.chatSession.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    include: sessionInclude,
  });
  return sessions.map(toSessionView);
}

export async function getSession(
  userId: string,
  sessionId: string,
): Promise<SessionView & { messages: MessageView[] }> {
  const session = await findSession(userId, sessionId);
  const messages = await prisma.chatMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: 'asc' },
    include: messageInclude,
  });
  return { ...toSessionView(session), messages: messages.map(toMessageView) };
}

/** Changes which documents the chat searches. */
export async function updateSession(
  userId: string,
  sessionId: string,
  documentIds: string[],
): Promise<SessionView> {
  await findSession(userId, sessionId);
  await assertOwnsDocuments(userId, documentIds);
  const session = await prisma.chatSession.update({
    where: { id: sessionId },
    data: { documents: { deleteMany: {}, create: toDocumentRows(documentIds) } },
    include: sessionInclude,
  });
  return toSessionView(session);
}

export async function deleteSession(userId: string, sessionId: string): Promise<void> {
  const { count } = await prisma.chatSession.deleteMany({ where: { id: sessionId, userId } });
  if (count === 0) throw sessionNotFound();
}

/**
 * Answers a question and saves both messages. Nothing is saved when answering fails, so the
 * question can simply be sent again.
 */
export async function ask(
  userId: string,
  sessionId: string,
  question: string,
): Promise<MessageView[]> {
  const askedAt = new Date();
  const session = await findSession(userId, sessionId);

  const documents = await prisma.document.findMany({
    where: {
      id: { in: session.documents.map(({ documentId }) => documentId) },
      userId,
      deletedAt: null,
      currentVersionId: { not: null },
    },
    select: { currentVersionId: true },
  });
  const versionIds = documents.flatMap(({ currentVersionId }) => currentVersionId ?? []);
  if (versionIds.length === 0) {
    throw new AppError(
      409,
      'NO_READY_DOCUMENTS',
      'None of the selected documents are ready. Select another or wait for processing to finish',
    );
  }

  const answer = await answerQuestion(userId, question, versionIds);

  const messages = await prisma.$transaction(async (tx) => {
    // Locks the sources. If one was deleted or replaced meanwhile, the answer is not saved.
    const citedDocuments = new Set(answer.citations.map(({ documentId }) => documentId));
    const { count } = await tx.document.updateMany({
      where: {
        id: { in: [...citedDocuments] },
        deletedAt: null,
        currentVersionId: { in: answer.citations.map(({ versionId }) => versionId) },
      },
      data: { deletedAt: null },
    });
    if (count !== citedDocuments.size) {
      throw new AppError(409, 'SOURCES_CHANGED', 'A document changed. Please ask again');
    }

    const userMessage = await tx.chatMessage.create({
      data: { sessionId, role: 'USER', content: question, createdAt: askedAt },
      include: messageInclude,
    });
    const assistantMessage = await tx.chatMessage.create({
      data: {
        sessionId,
        role: 'ASSISTANT',
        content: answer.content,
        createdAt: new Date(),
        citations: { create: answer.citations },
      },
      include: messageInclude,
    });
    await tx.chatSession.update({
      where: { id: sessionId },
      data: { title: session.title ?? question.slice(0, TITLE_LENGTH), updatedAt: new Date() },
    });
    return [userMessage, assistantMessage];
  });
  return messages.map(toMessageView);
}
