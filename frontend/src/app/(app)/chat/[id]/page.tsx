import type { Metadata } from "next";
import { Suspense } from "react";

import { Loading } from "@/components/ui/feedback";
import { ChatView } from "@/features/chat/chat-view";

export const metadata: Metadata = { title: "Chat" };

export default function Page({ params }: PageProps<"/chat/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ id }) => (
        <ChatView key={id} id={id} />
      ))}
    </Suspense>
  );
}
