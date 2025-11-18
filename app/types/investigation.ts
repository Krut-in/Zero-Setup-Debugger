export interface ExecutionStep {
  step: number
  file: string
  line: number
  function: string
  codeSnippet: string
  description: string
  dataFlow: string
  type: "entry" | "normal" | "error"
}

export interface Hypothesis {
  id: string
  description: string
  testScenario: string
  expectedBehavior: string
  actualBehavior: string
  confidence: number
  testScript: string
  result?: "pending" | "reproduced" | "failed"
}

export interface Investigation {
  id: string
  createdAt: Date
  stackTrace: string
  repoUrl: string
  branch: string
  userJourney?: string
  environment?: string
  errorType: string
  errorMessage: string
  errorCategory?: "null_reference" | "type_error" | "async_error" | "network_error" | "auth_error" | "other"
  affectedFiles: string[]
  executionPath: ExecutionStep[]
  hypotheses: Hypothesis[]
  sandboxId?: string
  sandboxUrl?: string
  status: "pending" | "parsing" | "categorizing" | "analyzing" | "creating-sandbox" | "generating-hypotheses" | "completed" | "error"
}

