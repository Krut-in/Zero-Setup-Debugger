import { BugSubmissionForm } from "./components/BugSubmissionForm"

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0f0f0f] text-[#f5f5f5]">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center space-y-6 mb-12">
          <h1 className="text-6xl font-bold text-[#d4af37] mb-4">
            🕵️ StackTrace Sherlock
          </h1>
          <p className="text-2xl text-[#f5f5f5]/80 mb-2">
            Reproduce bugs instantly. Debug faster.
          </p>
          <p className="text-lg text-[#f5f5f5]/60 max-w-2xl mx-auto">
            Paste your stack trace, point us to your GitHub repo, and we&apos;ll analyze the error,
            trace the execution path, generate reproduction hypotheses, and create a live sandbox
            for testing—all in minutes instead of hours.
          </p>
        </div>
        <BugSubmissionForm />
      </div>
    </main>
  )
}

