import { fileUrl } from "@/services/document.service";
import type { ChatMessage, Citation } from "@/types/api";

import { CopyButton } from "./copy-button";

export function Question({ text }: { text: string }) {
  return (
    <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-accent-soft px-4 py-2.5 break-words whitespace-pre-wrap">
      {text}
    </p>
  );
}

export function Message({ message }: { message: ChatMessage }) {
  const { id, kind, content, citations } = message;

  if (kind === "question") return <Question text={content} />;
  if (kind !== "answer") {
    return (
      <p className="max-w-[65ch] rounded-lg border border-border bg-surface px-5 py-4 text-muted">
        {kind === "not_found" && <strong className="block text-warning">No answer found</strong>}
        {content}
      </p>
    );
  }
  return (
    <div className="max-w-[65ch]">
      <p className="text-lg leading-relaxed break-words whitespace-pre-wrap">
        <AnswerText messageId={id} text={content} />
      </p>
      <div className="mt-5 mb-2 flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted">Where this comes from</h3>
        <CopyButton text={content} />
      </div>
      <ol className="space-y-2">
        {citations.map((citation) => (
          <Source key={citation.marker} messageId={id} citation={citation} />
        ))}
      </ol>
    </div>
  );
}

const sourceId = (messageId: string, marker: number | string) => `source-${messageId}-${marker}`;

/** Turns each [n] into a link to its source below. */
function AnswerText({ messageId, text }: { messageId: string; text: string }) {
  return text.split(/(\[\d+\])/).map((part, index) => {
    const marker = /^\[(\d+)\]$/.exec(part)?.[1];
    return marker ? (
      <a
        key={index}
        href={`#${sourceId(messageId, marker)}`}
        aria-label={`Source ${marker}`}
        className="mx-0.5 rounded bg-highlight px-1.5 text-sm font-medium hover:underline"
      >
        {marker}
      </a>
    ) : (
      part
    );
  });
}

function Source({ messageId, citation }: { messageId: string; citation: Citation }) {
  const { marker, documentId, versionId, documentTitle, versionNumber, pageNumber } = citation;
  const place = pageNumber ? `page ${pageNumber}` : `passage ${citation.passageNumber}`;
  const isPdf = citation.mimeType === "application/pdf";
  return (
    <li
      id={sourceId(messageId, marker)}
      className="rounded-md border border-border bg-surface scroll-mt-6 px-5 py-4 text-sm target:border-accent"
    >
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        <span className="min-w-0 font-medium break-all">
          <span className="mr-2 rounded bg-highlight px-1.5">{marker}</span>
          {documentTitle}, {place}
          <span className="font-normal text-muted"> (version {versionNumber})</span>
        </span>
        <a
          href={fileUrl(documentId, versionId, pageNumber)}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-accent underline underline-offset-4"
        >
          {isPdf ? `Open ${place}` : "Open file"}
        </a>
      </div>
      <blockquote className="mt-3 font-document text-base leading-relaxed break-words whitespace-pre-wrap">
        <mark className="bg-highlight text-foreground">{citation.quote}</mark>
      </blockquote>
    </li>
  );
}
