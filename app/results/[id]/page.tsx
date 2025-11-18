"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import type { Investigation } from "@/app/types/investigation"
import { Loader2, CheckCircle, XCircle, Copy, ExternalLink, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import Editor from "@monaco-editor/react"

/**
 * Results page for displaying investigation results
 * Shows error analysis, execution path, hypotheses, and sandbox link
 */
export default function ResultsPage() {
  const params = useParams()
  const router = useRouter()
  const investigationId = params.id as string

  const [investigation, setInvestigation] = useState<Investigation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!investigationId) {
      setError("Invalid investigation ID")
      setLoading(false)
      return
    }

    let pollTimeoutId: NodeJS.Timeout | null = null
    let isMounted = true
    let pollCount = 0
    const MAX_POLL_ATTEMPTS = 300 // Maximum 10 minutes (300 * 2 seconds)
    const POLL_INTERVAL = 2000 // 2 seconds

    // Poll for investigation status
    const pollInvestigation = async () => {
      if (!isMounted) return

      try {
        const response = await fetch(`/api/investigate/${investigationId}`)
        if (!response.ok) {
          if (response.status === 404) {
            if (isMounted) {
              setError("Investigation not found")
              setLoading(false)
            }
            return
          }
          throw new Error("Failed to fetch investigation")
        }

        const data = await response.json()
        
        if (isMounted) {
          setInvestigation(data)
        }

        // If investigation is still in progress, poll again
        if (
          data.status !== "completed" &&
          data.status !== "error"
        ) {
          pollCount++
          
          // Stop polling after max attempts to prevent infinite loops
          if (pollCount >= MAX_POLL_ATTEMPTS) {
            if (isMounted) {
              setError("Investigation is taking longer than expected. Please refresh the page.")
              setLoading(false)
            }
            return
          }

          // Schedule next poll
          pollTimeoutId = setTimeout(pollInvestigation, POLL_INTERVAL)
        } else {
          if (isMounted) {
            setLoading(false)
          }
        }
      } catch (err) {
        console.error("Error fetching investigation:", err)
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to fetch investigation")
          setLoading(false)
        }
      }
    }

    // Start polling
    pollInvestigation()

    // Cleanup function to prevent memory leaks
    return () => {
      isMounted = false
      if (pollTimeoutId) {
        clearTimeout(pollTimeoutId)
      }
    }
  }, [investigationId])

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error("Failed to copy:", err)
    }
  }

  const getStatusIcon = (status: Investigation["status"]) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-5 w-5 text-green-500" />
      case "error":
        return <XCircle className="h-5 w-5 text-red-500" />
      default:
        return <Loader2 className="h-5 w-5 text-[#d4af37] animate-spin" />
    }
  }

  const getStatusText = (status: Investigation["status"]) => {
    switch (status) {
      case "pending":
        return "Waiting to start..."
      case "parsing":
        return "Parsing stack trace..."
      case "categorizing":
        return "Categorizing error..."
      case "analyzing":
        return "Analyzing code flow..."
      case "creating-sandbox":
        return "Creating sandbox..."
      case "generating-hypotheses":
        return "Generating hypotheses..."
      case "completed":
        return "Investigation complete!"
      case "error":
        return "Investigation failed"
      default:
        return "Processing..."
    }
  }

  const formatErrorCategory = (category?: string) => {
    if (!category) return "Unknown"
    return category
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  }

  if (loading && !investigation) {
    return (
      <main className="min-h-screen bg-[#0f0f0f] text-[#f5f5f5]">
        <div className="container mx-auto px-4 py-16">
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <Loader2 className="h-12 w-12 text-[#d4af37] animate-spin mb-4" />
            <p className="text-xl text-[#f5f5f5]/80">Loading investigation...</p>
          </div>
        </div>
      </main>
    )
  }

  if (error || !investigation) {
    return (
      <main className="min-h-screen bg-[#0f0f0f] text-[#f5f5f5]">
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-2xl mx-auto">
            <div className="bg-red-900/20 border border-red-500/50 rounded-lg p-6">
              <div className="flex items-center gap-3 mb-2">
                <AlertCircle className="h-6 w-6 text-red-500" />
                <h2 className="text-2xl font-bold text-red-400">Error</h2>
              </div>
              <p className="text-red-300 mb-4">{error || "Investigation not found"}</p>
              <Button
                onClick={() => router.push("/")}
                className="bg-[#d4af37] hover:bg-[#b8941f] text-[#0f0f0f]"
              >
                Return to Home
              </Button>
            </div>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#0f0f0f] text-[#f5f5f5]">
      <div className="container mx-auto px-4 py-16">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-4xl font-bold text-[#d4af37]">
              🕵️ Investigation Results
            </h1>
            <div className="flex items-center gap-2">
              {getStatusIcon(investigation.status)}
              <span className="text-lg">{getStatusText(investigation.status)}</span>
            </div>
          </div>
          <p className="text-[#f5f5f5]/60">
            Investigation ID: <code className="text-[#d4af37]">{investigation.id}</code>
          </p>
        </div>

        {/* Error Summary */}
        <div className="bg-[#1a1a1a] border border-[#333] rounded-lg p-6 mb-6">
          <h2 className="text-2xl font-bold mb-4 text-[#d4af37]">Error Summary</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-[#f5f5f5]/60 mb-1">Error Type</p>
              <p className="text-lg font-semibold">{investigation.errorType || "Unknown"}</p>
            </div>
            {investigation.errorCategory && (
              <div>
                <p className="text-sm text-[#f5f5f5]/60 mb-1">Category</p>
                <p className="text-lg font-semibold">{formatErrorCategory(investigation.errorCategory)}</p>
              </div>
            )}
          </div>
          <div className="mt-4">
            <p className="text-sm text-[#f5f5f5]/60 mb-1">Error Message</p>
            <p className="text-lg text-red-400 font-mono bg-[#0f0f0f] p-3 rounded border border-[#333]">
              {investigation.errorMessage || "No error message available"}
            </p>
          </div>
          {investigation.userJourney && (
            <div className="mt-4">
              <p className="text-sm text-[#f5f5f5]/60 mb-1">User Journey</p>
              <p className="text-[#f5f5f5]/80">{investigation.userJourney}</p>
            </div>
          )}
        </div>

        {/* Sandbox Link */}
        {investigation.sandboxUrl && (
          <div className="bg-gradient-to-r from-[#d4af37]/20 to-[#d4af37]/10 border-2 border-[#d4af37] rounded-lg p-6 mb-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <h3 className="text-xl font-bold mb-2 text-[#d4af37]">🚀 Sandbox Ready!</h3>
                <p className="text-[#f5f5f5]/80 mb-2">Your bug has been reproduced in a live environment</p>
                <code className="text-sm text-[#d4af37] break-all">{investigation.sandboxUrl}</code>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => copyToClipboard(investigation.sandboxUrl!)}
                  variant="outline"
                  className="border-[#d4af37] text-[#d4af37] hover:bg-[#d4af37]/10"
                >
                  <Copy className="h-4 w-4 mr-2" />
                  {copied ? "Copied!" : "Copy URL"}
                </Button>
                <Button
                  onClick={() => window.open(investigation.sandboxUrl, "_blank")}
                  className="bg-[#d4af37] hover:bg-[#b8941f] text-[#0f0f0f]"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open Sandbox
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Execution Path */}
        {investigation.executionPath.length > 0 && (
          <div className="bg-[#1a1a1a] border border-[#333] rounded-lg p-6 mb-6">
            <h2 className="text-2xl font-bold mb-4 text-[#d4af37]">Execution Path</h2>
            <div className="space-y-4">
              {investigation.executionPath.map((step, index) => (
                <div
                  key={index}
                  className={`border rounded-lg p-4 ${
                    step.type === "error"
                      ? "border-red-500/50 bg-red-900/10"
                      : step.type === "entry"
                      ? "border-green-500/50 bg-green-900/10"
                      : "border-[#333] bg-[#0f0f0f]"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#d4af37] text-[#0f0f0f] flex items-center justify-center font-bold">
                      {step.step}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-mono text-sm text-[#d4af37]">
                          {step.file}:{step.line}
                        </span>
                        <span className="text-sm text-[#f5f5f5]/60">in</span>
                        <span className="font-semibold">{step.function}</span>
                        {step.type === "error" && (
                          <span className="px-2 py-1 bg-red-500/20 text-red-400 text-xs rounded">
                            ERROR
                          </span>
                        )}
                        {step.type === "entry" && (
                          <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded">
                            ENTRY
                          </span>
                        )}
                      </div>
                      <p className="text-[#f5f5f5]/80 mb-2">{step.description}</p>
                      {step.dataFlow && (
                        <p className="text-sm text-[#f5f5f5]/60 mb-2">
                          <span className="font-semibold">Data Flow:</span> {step.dataFlow}
                        </p>
                      )}
                      {step.codeSnippet && (
                        <div className="mt-3">
                          <Editor
                            height="150px"
                            defaultLanguage="javascript"
                            value={step.codeSnippet}
                            theme="vs-dark"
                            options={{
                              readOnly: true,
                              minimap: { enabled: false },
                              scrollBeyondLastLine: false,
                              fontSize: 12,
                              lineNumbers: "off",
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Hypotheses */}
        {investigation.hypotheses.length > 0 && (
          <div className="bg-[#1a1a1a] border border-[#333] rounded-lg p-6 mb-6">
            <h2 className="text-2xl font-bold mb-4 text-[#d4af37]">Reproduction Hypotheses</h2>
            <div className="space-y-4">
              {investigation.hypotheses.map((hypothesis, index) => (
                <div
                  key={hypothesis.id}
                  className={`border rounded-lg p-4 ${
                    index === 0
                      ? "border-[#d4af37]/50 bg-[#d4af37]/10"
                      : "border-[#333] bg-[#0f0f0f]"
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-lg text-[#d4af37]">#{hypothesis.id}</span>
                      {index === 0 && (
                        <span className="px-2 py-1 bg-[#d4af37]/20 text-[#d4af37] text-xs rounded">
                          TOP HYPOTHESIS
                        </span>
                      )}
                    </div>
                    <span className="text-sm text-[#f5f5f5]/60">
                      Confidence: {(hypothesis.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-lg font-semibold mb-2">{hypothesis.description}</p>
                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="text-[#f5f5f5]/60">Test Scenario: </span>
                      <span className="text-[#f5f5f5]/80">{hypothesis.testScenario}</span>
                    </div>
                    <div>
                      <span className="text-[#f5f5f5]/60">Expected: </span>
                      <span className="text-green-400">{hypothesis.expectedBehavior}</span>
                    </div>
                    <div>
                      <span className="text-[#f5f5f5]/60">Actual: </span>
                      <span className="text-red-400">{hypothesis.actualBehavior}</span>
                    </div>
                    {hypothesis.testScript && (
                      <div className="mt-2">
                        <p className="text-[#f5f5f5]/60 mb-1">Test Script:</p>
                        <code className="block bg-[#0f0f0f] p-2 rounded border border-[#333] text-xs text-[#d4af37]">
                          {hypothesis.testScript}
                        </code>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Affected Files */}
        {investigation.affectedFiles.length > 0 && (
          <div className="bg-[#1a1a1a] border border-[#333] rounded-lg p-6 mb-6">
            <h2 className="text-2xl font-bold mb-4 text-[#d4af37]">Affected Files</h2>
            <ul className="space-y-2">
              {investigation.affectedFiles.map((file, index) => (
                <li key={index} className="font-mono text-sm text-[#f5f5f5]/80">
                  • {file}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-4">
          <Button
            onClick={() => router.push("/")}
            variant="outline"
            className="border-[#333] text-[#f5f5f5] hover:bg-[#1a1a1a]"
          >
            Start New Investigation
          </Button>
        </div>
      </div>
    </main>
  )
}

