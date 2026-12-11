import type { Metadata } from "next";
import { Suspense } from "react";

import { Loading } from "@/components/ui/feedback";
import { DocumentDetail } from "@/features/documents/document-detail";

export const metadata: Metadata = { title: "Document" };

export default function Page({ params }: PageProps<"/documents/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      {params.then(({ id }) => (
        <DocumentDetail key={id} id={id} />
      ))}
    </Suspense>
  );
}
