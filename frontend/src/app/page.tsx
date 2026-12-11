import { Header } from "@/components/layout/header";
import { SampleAnswer } from "@/components/sample-answer";
import { ButtonLink } from "@/components/ui/button";
import { ApiStatus } from "@/features/health/api-status";

const steps = [
  {
    title: "Upload your files",
    text: "PDF, Word and text files, up to 10 MB each. Only you can see them.",
  },
  {
    title: "Ask a question",
    text: "Choose which documents to search and ask in your own words.",
  },
  {
    title: "Check the source",
    text: "Every answer shows the exact words it came from and opens the page.",
  },
];

export default function Home() {
  return (
    <>
      <Header>
        <ButtonLink href="/login" variant="secondary">
          Log in
        </ButtonLink>
      </Header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-5">
        <section className="grid items-center gap-12 py-12 lg:grid-cols-2 lg:py-24">
          <div>
            <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
              Ask your documents. <span className="bg-highlight px-1">See the proof.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-muted">
              ViralLens answers questions from your own files and quotes the page each answer came
              from. If your files don’t say, it tells you.
            </p>
            <ButtonLink href="/signup" className="mt-8 px-6! py-3! text-base!">
              Create an account
            </ButtonLink>
          </div>
          <SampleAnswer />
        </section>

        <ol className="grid gap-8 border-t border-border py-12 sm:grid-cols-3">
          {steps.map(({ title, text }, index) => (
            <li key={title}>
              <h2 className="font-medium">
                <span className="mr-2 text-accent">{index + 1}</span>
                {title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>

        <div className="pb-12">
          <ApiStatus />
        </div>
      </main>
    </>
  );
}
