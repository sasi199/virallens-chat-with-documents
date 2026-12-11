/** Shows visitors what an answer looks like. The document is the one in /samples. */
export function SampleAnswer() {
  return (
    <figure className="rounded-xl border border-border bg-surface p-6 sm:p-8">
      <figcaption className="mb-5 text-sm text-muted">Example answer</figcaption>
      <p className="ml-auto w-fit rounded-2xl rounded-br-sm bg-accent-soft px-4 py-2.5">
        How much sick leave do I get?
      </p>
      <p className="mt-5 text-lg leading-relaxed">
        You get 10 days of paid sick leave per year.{" "}
        <span className="rounded bg-highlight px-1.5 text-sm font-medium">1</span>
      </p>
      <div className="mt-5 rounded-lg border border-border bg-background px-5 py-4">
        <p className="text-sm font-medium">
          <span className="mr-2 rounded bg-highlight px-1.5">1</span>
          leave-policy.pdf, page 3
        </p>
        <p className="mt-3 font-document leading-relaxed text-muted">
          Sick leave.{" "}
          <mark className="bg-highlight text-foreground">
            Employees receive 10 days of paid sick leave per year.
          </mark>{" "}
          A doctor’s note is required after 3 consecutive days.
        </p>
      </div>
    </figure>
  );
}
