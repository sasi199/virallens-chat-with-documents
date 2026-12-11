import { apiClient } from "@/lib/api/client";
import type { ChatMessage, ChatSession } from "@/types/api";

type SessionData = { session: ChatSession };

export const listChats = async (signal: AbortSignal) =>
  (await apiClient.get<{ sessions: ChatSession[] }>("/chats", { signal })).sessions;

export const getChat = async (id: string, signal: AbortSignal) =>
  (
    await apiClient.get<{ session: ChatSession & { messages: ChatMessage[] } }>(`/chats/${id}`, {
      signal,
    })
  ).session;

export const createChat = async (documentIds: string[]) =>
  (await apiClient.post<SessionData>("/chats", { documentIds })).session;

export const updateChat = async (id: string, documentIds: string[]) =>
  (await apiClient.patch<SessionData>(`/chats/${id}`, { documentIds })).session;

export const deleteChat = (id: string) => apiClient.delete<void>(`/chats/${id}`);

export const askQuestion = async (id: string, question: string) =>
  (await apiClient.post<{ messages: ChatMessage[] }>(`/chats/${id}/messages`, { question }))
    .messages;
