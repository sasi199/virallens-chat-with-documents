import type { Metadata } from "next";

import { NewChat } from "@/features/chat/new-chat";

export const metadata: Metadata = { title: "New chat" };

export default function Page() {
  return <NewChat />;
}
