export default function Loading() {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--ink-primary)] flex flex-col">
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-10 animate-pulse">
        <div className="h-8 w-48 bg-[var(--bg-subtle)] rounded-[2px]" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border border-[var(--rule-hairline)] bg-[var(--bg-sheet)] p-8">
          <div className="lg:col-span-5 h-72 bg-[var(--bg-subtle)] rounded-[2px]" />
          <div className="lg:col-span-7 space-y-4">
            <div className="h-4 w-32 bg-[var(--bg-subtle)] rounded-[2px]" />
            <div className="h-10 w-3/4 bg-[var(--bg-subtle)] rounded-[2px]" />
            <div className="h-20 w-full bg-[var(--bg-subtle)] rounded-[2px]" />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="aspect-[2/3] bg-[var(--bg-subtle)] rounded-[2px]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
