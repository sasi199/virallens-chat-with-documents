import type { Metadata } from "next";

import { UploadForm } from "@/features/documents/upload-form";

export const metadata: Metadata = { title: "Upload documents" };

export default function Page() {
  return <UploadForm />;
}
