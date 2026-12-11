"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { ErrorNote, Loading } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { useResource } from "@/hooks/use-resource";
import { errorMessage } from "@/lib/api/api-error";
import { askQuestion, getChat, updateChat } from "@/services/chat.service";
import { listDocuments } from "@/services/document.service";

import { DocumentPicker } from "./document-picker";
import { Message, Question } from "./message";

const MAX_LENGTH = 2000;

export function ChatView({ id }: { id: string }) {
  const load = useCallback((signal: AbortSignal) => getChat(id, signal), [id]);
  const { data: chat, error, reload, setData: setChat } = useResource(load);
  const { data: library } = useResource(listDocuments);

  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string>();
  const [actionError, setActionError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const end = useRef<HTMLDivElement>(null);
  const messageCount = chat?.messages.length ?? 0;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messageCount, pending]);

  if (!chat) {
    return (
      <Page title="Chat">
        {error ? <ErrorNote message={error} onRetry={reload} /> : <Loading />}
      </Page>
    );
  }

  const selected = chat.documents.map((document) => document.id);

  async function ask() {
    const question = draft.trim();
    if (!question || pending !== undefined) return;
    setDraft("");
    setPending(question);
    setActionError(undefined);
    try {
      const messages = await askQuestion(id, question);
      setChat(
        (current) =>
          current && {
            ...current,
            title: current.title ?? question,
            messages: [...current.messages, ...messages],
          },
      );
    } catch (reason) {
      setActionError(errorMessage(reason));
      // Nothing was saved, so give the question back.
      setDraft(question);
    } finally {
      setPending(undefined);
    }
  }

  async function selectDocuments(documentIds: string[]) {
    if (documentIds.length === 0) {
      setActionError("Keep at least one document selected");
      return;
    }
    setSaving(true);
    setActionError(undefined);
    try {
      const { documents } = await updateChat(id, documentIds);
      setChat((current) => current && { ...current, documents });
    } catch (reason) {
      setActionError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask();
  }

  function submitOnEnter(event: KeyboardEvent) {
    // While composing (for example Tamil or Japanese), Enter confirms the text.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void ask();
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pt-6 lg:pt-10">
      <h1 className="mb-4 line-clamp-2 text-2xl font-semibold tracking-tight break-words">
        {chat.title ?? "New chat"}
      </h1>
      <details className="mb-6 rounded-lg border border-border bg-surface px-5 py-3 text-sm">
        <summary className="cursor-pointer break-words">
          <span className="font-medium">Searching:</span>{" "}
          {chat.documents.map(({ title }) => title).join(", ") || "no documents"}
        </summary>
        <div className="mt-3">
          {library ? (
            <DocumentPicker
              documents={library.documents}
              selected={selected}
              disabled={saving}
              onChange={(documentIds) => void selectDocuments(documentIds)}
            />
          ) : (
            <Loading label="Loading documents…" />
          )}
        </div>
      </details>

      <div className="flex-1 space-y-8" aria-live="polite">
        {chat.messages.length === 0 && pending === undefined && (
          <div className="py-12 text-center">
            <Icon name="search" className="mx-auto size-8 text-accent" />
            <p className="mt-4 text-lg font-medium">What do you want to find?</p>
            <p className="mx-auto mt-2 max-w-md text-muted">
              Each question is answered on its own, so include the details it needs.
            </p>
          </div>
        )}
        {chat.messages.map((message) => (
          <Message key={message.id} message={message} />
        ))}
        {pending !== undefined && (
          <>
            <Question text={pending} />
            <Loading label="Reading your documents…" />
          </>
        )}
      </div>

      <form
        onSubmit={submit}
        className="sticky bottom-16 mt-8 space-y-3 bg-background pt-2 pb-4 lg:bottom-0 lg:pb-6"
      >
        <ErrorNote message={actionError} />
        <div className="flex items-end gap-2 rounded-xl border border-border bg-surface p-2 focus-within:border-accent">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={submitOnEnter}
            maxLength={MAX_LENGTH}
            rows={2}
            aria-label="Your question"
            placeholder="Ask a question about your documents"
            className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1 outline-none"
          />
          <Button type="submit" disabled={pending !== undefined || !draft.trim()}>
            <Icon name="send" className="size-4" />
            Send
          </Button>
        </div>
      </form>
      <div ref={end} className="scroll-mb-16 lg:scroll-mb-0" />
    </main>
  );
}
