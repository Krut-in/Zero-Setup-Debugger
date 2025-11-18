# System Prompts for StackTrace Sherlock Project

## Overview

These system prompts are designed to guide an AI agent (Cursor IDE/Composer) to build the StackTrace Sherlock MVP incrementally. Each prompt builds upon the previous one, ensuring the AI has proper context and avoids hallucination. The first 7 prompts are essential for a functional MVP; prompts 8-10 are optional enhancements.

---

## PROMPT 1: Project Setup & Foundation

**Context:** You are building StackTrace Sherlock, a bug reproduction tool that automates the process of recreating bugs in isolated sandboxes. This is a Next.js 14 application using the App Router pattern.

**Your Task:**

1. Create a new Next.js 14 project with TypeScript and the App Router structure
2. Install and configure the following dependencies:

   - Tailwind CSS with proper configuration
   - shadcn/ui component library (initialize with `npx shadcn-ui@latest init`)
   - OpenAI SDK (`openai`)
   - Daytona SDK (check latest package name: `@daytonaio/sdk` or similar)
   - Monaco Editor (`@monaco-editor/react`)
   - React Flow (`reactflow`) for future visualization
   - Lucide React (`lucide-react`) for icons
   - Server-Sent Events support (native in Next.js)

3. Set up environment variables file (`.env.local`) with placeholders:

   - `OPENAI_API_KEY` (placeholder)
   - `DAYTONA_API_KEY` (placeholder)
   - `DAYTONA_API_URL` (placeholder)
   - `NEXT_PUBLIC_APP_URL` (for SSE endpoints)

4. Create the following folder structure:

   ```
   /app
     /api
       /investigate
         route.ts
     /components
       /ui (shadcn components will go here)
     /lib
       /ai (AI-related utilities)
       /daytona (Daytona SDK utilities)
     /types (TypeScript interfaces)
   ```

5. Create TypeScript interfaces in `/app/types/investigation.ts`:

   - `Investigation` interface with: id, createdAt, stackTrace, repoUrl, branch, userJourney?, environment?, errorType, errorMessage, affectedFiles, executionPath, hypotheses, sandboxId, sandboxUrl, status
   - `ExecutionStep` interface with: step, file, line, function, codeSnippet, description, dataFlow, type
   - `Hypothesis` interface with: id, description, testScenario, expectedBehavior, actualBehavior, confidence, testScript, result

6. Create a basic homepage at `/app/page.tsx` with:
   - Hero section with title "🕵️ StackTrace Sherlock"
   - Tagline "Reproduce bugs instantly. Debug faster."
   - Dark theme background (detective noir style: dark background #0f0f0f, gold accent #d4af37)

**Important:**

- Use TypeScript strictly - no `any` types
- Follow Next.js 14 App Router conventions
- Ensure all imports are correct and dependencies are properly installed
- Test that the development server runs without errors
- Do NOT create the form yet - that's for the next prompt

**Success Criteria:**

- Project runs with `npm run dev`
- No TypeScript errors
- Tailwind CSS is working
- All dependencies are installed
- Folder structure is created

---

## PROMPT 2: Input Form & Basic UI

**Context:** You've set up the Next.js project foundation. Now you need to create the user input interface where junior developers submit bug reports.

**Your Task:**

1. Create a form component at `/app/components/BugSubmissionForm.tsx` with the following fields:

   - Stack trace (textarea, required, placeholder: "Paste your stack trace here...")
   - GitHub repository URL (text input, required, placeholder: "https://github.com/owner/repo")
   - Branch name (text input, default: "main", required)
   - User journey (textarea, optional, placeholder: "Describe what the user did: e.g., 'Clicked login → entered email → clicked submit'")
   - Environment info (text input, optional, placeholder: "Browser, OS, etc.")

2. Add form validation:

   - Stack trace must not be empty
   - GitHub URL must be a valid GitHub URL format
   - Branch name must not be empty
   - Show validation errors clearly

3. Style the form using Tailwind CSS with the detective noir theme:

   - Dark background (#0f0f0f)
   - Gold accent color (#d4af37) for buttons and highlights
   - Off-white text (#f5f5f5)
   - Proper spacing and typography (Inter font family)
   - Responsive design (mobile-friendly)

4. Create a submit button that:

   - Shows loading state when clicked
   - Disables during submission
   - Calls an API endpoint (you'll create this in the next prompt)

5. Update `/app/page.tsx` to include the form:

   - Center the form on the page
   - Add proper spacing and layout
   - Include a brief description above the form explaining what StackTrace Sherlock does

6. Create a client component wrapper if needed (use "use client" directive for form interactivity)

**Important:**

- Use shadcn/ui components where possible (Button, Input, Textarea, Label)
- Ensure proper accessibility (labels, ARIA attributes)
- Handle form state with React hooks (useState)
- Do NOT implement the API endpoint yet - just prepare the form to call `/api/investigate` with POST method

**Success Criteria:**

- Form renders correctly with all fields
- Validation works (shows errors for invalid inputs)
- Form submission triggers a function (can be console.log for now)
- UI matches the detective noir theme
- Responsive on mobile devices

---

## PROMPT 3: Backend API & Stack Trace Parsing

**Context:** You have the input form ready. Now you need to create the backend API endpoint that receives the form data and starts the investigation process.

**Your Task:**

1. Create `/app/api/investigate/route.ts` as a POST endpoint that:

   - Receives JSON body: { stackTrace, repoUrl, branch, userJourney?, environment? }
   - Validates the input data
   - Generates a unique investigation ID (use `crypto.randomUUID()` or similar)
   - Returns { investigationId } immediately (async processing will happen)

2. Create `/app/lib/ai/stackTraceParser.ts`:

   - Function that takes raw stack trace string
   - Uses OpenAI API (GPT-4o-mini) with this system prompt:

     ```
     You are a Stack Trace Parser specialized in extracting structured information from error stack traces.

     TASK: Given a raw stack trace, extract:
     1. Error type (e.g., TypeError, ReferenceError, NetworkError)
     2. Error message
     3. All file paths mentioned
     4. Line numbers for each file
     5. Function names in the call stack

     OUTPUT FORMAT: Return ONLY valid JSON:
     {
       "errorType": "string",
       "errorMessage": "string",
       "stackFrames": [
         {
           "file": "string",
           "line": number,
           "column": number,
           "function": "string"
         }
       ]
     }

     RULES:
     - If you cannot parse something, use null but don't fail
     - Identify the programming language/runtime from the format
     - The first frame is usually the error location
     - Be lenient with different stack trace formats
     - Never include explanations, only JSON
     ```

   - Parse the OpenAI response and return structured data
   - Handle errors gracefully (return null or throw descriptive errors)

3. Create `/app/lib/ai/errorCategorizer.ts`:

   - Function that takes parsed error data (from stackTraceParser)
   - Uses OpenAI API with this system prompt:

     ```
     You are an Error Categorization specialist who classifies errors into patterns.

     TASK: Given parsed error information, categorize it and provide reproduction hints.

     INPUT: { errorType, errorMessage, stackFrames }

     OUTPUT FORMAT: Return ONLY valid JSON:
     {
       "category": "null_reference" | "type_error" | "async_error" | "network_error" | "auth_error" | "other",
       "confidence": number (0-1),
       "commonCauses": ["cause1", "cause2", "cause3"],
       "reproductionHints": ["hint1", "hint2"]
     }

     CATEGORIES:
     - null_reference: null, undefined, None errors
     - type_error: Wrong type used (string vs number, etc.)
     - async_error: Promise rejection, async/await issues, callbacks
     - network_error: Fetch failed, CORS, timeouts
     - auth_error: Unauthorized, forbidden, token issues
     - other: Anything else
     ```

   - Return categorized error data

4. Set up OpenAI client in `/app/lib/ai/client.ts`:

   - Initialize OpenAI client with API key from environment variables
   - Export reusable functions for calling OpenAI
   - Include error handling and retry logic

5. Update the `/app/api/investigate/route.ts` to:

   - Call stackTraceParser with the submitted stack trace
   - Call errorCategorizer with parsed data
   - Store investigation state (use in-memory Map for MVP: `const investigations = new Map()`)
   - Return investigationId and initial status

6. Create a status endpoint `/app/api/investigate/[id]/status/route.ts`:
   - GET endpoint that returns investigation status
   - Returns: { status, progress, currentStep, error? }

**Important:**

- Use environment variables for API keys (never hardcode)
- Handle OpenAI API errors gracefully
- Ensure JSON parsing is safe (try-catch)
- Store investigation data temporarily in memory (Map structure)
- Use proper TypeScript types throughout

**Success Criteria:**

- API endpoint receives form data correctly
- Stack trace parsing works with sample stack traces
- Error categorization returns valid categories
- Investigation ID is generated and returned
- Status endpoint returns current investigation state

---

## PROMPT 4: Code Flow Analysis & GitHub Integration

**Context:** You can parse stack traces and categorize errors. Now you need to fetch actual code files from GitHub and analyze the execution flow.

**Your Task:**

1. Create `/app/lib/github/fileFetcher.ts`:

   - Function that takes: repoUrl, branch, filePaths (array)
   - Uses GitHub API to fetch file contents
   - Handles GitHub API authentication (use GITHUB_TOKEN env var if available, or unauthenticated requests)
   - Returns object: { [filePath]: fileContent }
   - Handles errors (file not found, rate limits, etc.)

2. Create `/app/lib/ai/codeFlowAnalyzer.ts`:

   - Function that takes: stackFrames, codeFiles (from GitHub), userJourney?
   - Uses OpenAI API with this system prompt:

     ```
     You are a Code Flow Analyzer who traces execution paths from stack traces.

     TASK: Given stack frames and actual code files, build an execution flow.

     INPUT: { stackFrames, codeFiles, userJourney }

     OUTPUT FORMAT: Return ONLY valid JSON:
     {
       "executionPath": [
         {
           "step": number,
           "file": "string",
           "line": number,
           "function": "string",
           "codeSnippet": "5 lines before and after",
           "description": "what happens at this step",
           "dataFlow": "what data is passed/transformed"
         }
       ],
       "entryPoint": "where execution started",
       "errorPoint": "where it failed"
     }

     RULES:
     - Start from the bottom of stack (entry point)
     - Work backwards to error location
     - Extract ±5 lines of code around each frame
     - Describe what each step does in plain English
     - Identify data transformations
     - Keep descriptions concise (1-2 sentences)
     ```

   - Parse and return execution path data

3. Update `/app/api/investigate/route.ts` to:

   - After parsing stack trace, extract file paths from stackFrames
   - Call fileFetcher to get code files from GitHub
   - Call codeFlowAnalyzer with stackFrames, codeFiles, and userJourney
   - Store executionPath in investigation state
   - Update investigation status to show progress

4. Add error handling for:

   - GitHub API rate limits (return helpful error message)
   - Invalid repository URLs
   - Private repositories (inform user they need to provide access)
   - Files that don't exist in the repository

5. Create a utility function `/app/lib/utils/github.ts`:
   - Function to parse GitHub URL and extract owner/repo
   - Function to construct GitHub API URLs
   - Function to handle GitHub API responses

**Important:**

- Handle GitHub API rate limits gracefully (check headers, return user-friendly errors)
- Cache file contents if possible (for demo purposes)
- Extract file paths correctly from stack frames (handle relative vs absolute paths)
- Ensure code snippets include proper context (±5 lines)
- Use proper TypeScript types for all GitHub API responses

**Success Criteria:**

- Can fetch files from public GitHub repositories
- Code flow analyzer returns valid execution path
- Execution path includes proper code snippets
- Handles errors gracefully (missing files, rate limits)
- Investigation state is updated with execution path

---

## PROMPT 5: Daytona Integration & Sandbox Creation

**Context:** You can analyze code flow. Now you need to integrate with Daytona to create isolated sandboxes where bugs can be reproduced.

**Your Task:**

1. Create `/app/lib/daytona/client.ts`:

   - Initialize Daytona SDK client with API key and URL from environment variables
   - Export functions for Daytona operations
   - Handle authentication and connection errors

2. Create `/app/lib/daytona/sandboxManager.ts`:

   - Function `createSandbox(repoUrl, branch)` that:

     - Creates a new Daytona workspace from GitHub repo
     - Waits for workspace to be ready
     - Installs dependencies (detect package.json, requirements.txt, etc. and run install commands)
     - Starts the development server (detect start script or default command)
     - Gets the public URL for the sandbox
     - Returns { sandboxId, sandboxUrl, status }

   - Function `waitForSandboxReady(sandboxId)` that polls until sandbox is ready
   - Function `executeCommand(sandboxId, command)` to run commands in sandbox
   - Handle errors gracefully (workspace creation fails, dependency install fails, etc.)

3. Update `/app/api/investigate/route.ts` to:

   - After code flow analysis, call `createSandbox(repoUrl, branch)`
   - Store sandboxId and sandboxUrl in investigation state
   - Update status to show "Creating sandbox..." progress
   - Handle sandbox creation errors

4. Create `/app/api/sandbox/[id]/route.ts`:

   - GET endpoint to check sandbox status
   - Returns sandbox information (URL, status, etc.)

5. Add environment variable checks:
   - Verify DAYTONA_API_KEY and DAYTONA_API_URL are set
   - Return helpful error if not configured

**Important:**

- Follow Daytona SDK documentation for workspace creation
- Handle async operations properly (use async/await)
- Poll for sandbox readiness (don't assume it's instant)
- Detect project type (Node.js, Python, etc.) and run appropriate install/start commands
- Store sandbox credentials securely
- Handle timeouts (sandbox creation might take 1-2 minutes)

**Success Criteria:**

- Can create Daytona workspace from GitHub repo
- Dependencies install successfully
- Development server starts
- Public URL is accessible
- Sandbox information is stored in investigation state
- Errors are handled gracefully

---

## PROMPT 6: Hypothesis Generation & Results Display

**Context:** You have sandboxes created. Now you need to generate reproduction hypotheses and display all results to the user.

**Your Task:**

1. Create `/app/lib/ai/hypothesisGenerator.ts`:

   - Function that takes: errorCategory, errorMessage, executionPath, userJourney?, codeContext
   - Uses OpenAI API with this system prompt:

     ```
     You are a Hypothesis Generator who creates testable reproduction scenarios.

     TASK: Given error analysis and code flow, generate specific hypotheses about how to reproduce the bug.

     INPUT: { errorCategory, errorMessage, executionPath, userJourney, codeContext }

     OUTPUT FORMAT: Return ONLY valid JSON with 3-4 hypotheses:
     {
       "hypotheses": [
         {
           "id": number,
           "description": "Clear statement of when bug occurs",
           "testScenario": "Exact steps to reproduce",
           "expectedBehavior": "What should happen",
           "actualBehavior": "What error occurs",
           "confidence": number (0-1),
           "testScript": "Pseudocode or actual code to test this"
         }
       ]
     }

     RULES:
     - Generate 3-4 hypotheses, ordered by likelihood
     - Each must be specific and testable
     - Include concrete test scenarios
     - Consider user journey if provided
     - Test scripts should be executable (API calls, function invocations)
     - Confidence based on error pattern match
     ```

   - Return hypotheses array

2. Update `/app/api/investigate/route.ts` to:

   - After sandbox creation, call hypothesisGenerator
   - Store hypotheses in investigation state
   - Mark investigation as "completed"
   - Return full investigation results

3. Create `/app/api/investigate/[id]/results/route.ts`:

   - GET endpoint that returns complete investigation results
   - Returns: { executionPath, hypotheses, sandboxUrl, errorType, errorMessage, status }

4. Create `/app/app/results/[id]/page.tsx`:

   - Server component that fetches investigation results
   - Display:
     - Error summary (type, message, category)
     - Execution path (list format for now, visualization comes later)
     - Hypotheses (numbered list with descriptions)
     - Sandbox URL (prominent button/link to open sandbox)
     - Code snippets at error locations (use Monaco Editor for syntax highlighting)
   - Style with detective noir theme
   - Add "Copy Sandbox URL" button functionality

5. Update the form submission flow:

   - After form submission, redirect to `/results/[investigationId]`
   - Show loading state while investigation is in progress
   - Poll status endpoint until investigation is complete

6. Create `/app/components/ExecutionPath.tsx`:

   - Component to display execution path steps
   - Show file, line number, function name
   - Display code snippets with syntax highlighting
   - Use collapsible sections for each step

7. Create `/app/components/HypothesesList.tsx`:
   - Component to display hypotheses
   - Show confidence scores
   - Highlight top hypothesis
   - Display test scenarios

**Important:**

- Use Monaco Editor for code display (syntax highlighting)
- Ensure results page is responsive
- Handle investigation not found (404)
- Show loading states properly
- Make sandbox URL prominent and easy to copy
- Use proper TypeScript types for all components

**Success Criteria:**

- Hypotheses are generated correctly (3-4 per investigation)
- Results page displays all investigation data
- Execution path is readable and well-formatted
- Code snippets have syntax highlighting
- Sandbox URL is accessible and copyable
- Page handles loading and error states

---

## PROMPT 7: Real-time Progress Updates & UI Polish

**Context:** You have a working MVP. Now you need to add real-time progress updates and polish the UI for a professional demo.

**Your Task:**

1. Implement Server-Sent Events (SSE) for real-time updates:

   - Create `/app/api/investigate/[id]/stream/route.ts`:
     - SSE endpoint that streams investigation progress
     - Emits events: "parsing", "categorizing", "analyzing", "creating-sandbox", "generating-hypotheses", "completed"
     - Closes connection when investigation is complete

2. Update investigation flow to emit progress events:

   - Modify `/app/api/investigate/route.ts` to update progress at each step
   - Store progress in investigation state
   - Emit SSE events as investigation progresses

3. Create `/app/components/ProgressIndicator.tsx`:

   - Component that connects to SSE endpoint
   - Displays progress steps with checkmarks/spinners
   - Shows current step prominently
   - Uses animations for smooth transitions
   - Steps: "Parsing stack trace...", "Categorizing error...", "Analyzing code flow...", "Creating sandbox...", "Generating hypotheses...", "Complete!"

4. Update results page to show progress:

   - Show ProgressIndicator while investigation is in progress
   - Transition smoothly to results when complete
   - Handle SSE connection errors gracefully

5. Add UI polish:

   - Improve typography (proper font sizes, line heights)
   - Add loading animations (spinning icons, progress bars)
   - Improve color contrast for accessibility
   - Add hover effects on interactive elements
   - Add detective-themed icons (magnifying glass, etc.)
   - Ensure mobile responsiveness is perfect

6. Create error handling UI:

   - Error boundary component
   - User-friendly error messages
   - Retry functionality for failed investigations
   - Clear error states in the UI

7. Add copy-to-clipboard functionality:

   - "Copy Sandbox URL" button
   - "Copy Reproduction Steps" button (generate markdown from hypotheses)
   - Show success toast when copied

8. Create a loading page `/app/app/investigating/[id]/page.tsx`:
   - Shows ProgressIndicator
   - Automatically redirects to results page when complete
   - Handles errors and shows retry option

**Important:**

- Use shadcn/ui Toast component for copy confirmations
- Ensure SSE connections are properly closed
- Handle browser compatibility for SSE
- Add proper error boundaries
- Test on mobile devices
- Ensure all animations are smooth and performant

**Success Criteria:**

- Real-time progress updates work smoothly
- UI is polished and professional
- Loading states are clear and informative
- Error handling is user-friendly
- Copy functionality works reliably
- Mobile experience is excellent
- Demo-ready appearance

---

## PROMPT 8 (OPTIONAL): Visual Execution Flow with React Flow

**Context:** You have a working MVP with list-based execution path. Now enhance it with a visual graph.

**Your Task:**

1. Install and configure React Flow:

   - Ensure `reactflow` is installed
   - Import necessary components and styles

2. Create `/app/components/ExecutionFlowGraph.tsx`:

   - Component that takes executionPath as prop
   - Uses React Flow to create nodes and edges:
     - Each execution step = one node
     - Nodes show: function name, file name, line number
     - Edges connect steps in sequence
     - Color code nodes: Green (entry) → Yellow (normal) → Red (error)
   - Make nodes clickable to show code snippets
   - Add zoom and pan controls
   - Style with detective theme colors

3. Update results page to use ExecutionFlowGraph:

   - Replace or complement list view with graph view
   - Add toggle between list and graph view
   - Ensure graph is responsive

4. Add node interaction:
   - Click node to show code snippet in sidebar/modal
   - Highlight connected nodes on hover
   - Show tooltips with step descriptions

**Important:**

- Ensure React Flow is properly styled
- Handle large execution paths (many nodes)
- Make graph accessible (keyboard navigation)
- Test performance with complex flows

**Success Criteria:**

- Visual graph displays execution path correctly
- Nodes are color-coded appropriately
- Interactive features work smoothly
- Graph is responsive and performant

---

## PROMPT 9 (OPTIONAL): Hypothesis Testing in Sandbox

**Context:** You generate hypotheses but don't test them. Now add automated testing.

**Your Task:**

1. Create `/app/lib/daytona/hypothesisTester.ts`:

   - Function that takes: sandboxId, hypothesis (with testScript)
   - Executes test script in sandbox
   - Checks if error reproduces
   - Returns: { reproduced: boolean, output: string, error?: string }

2. Update investigation flow:

   - After generating hypotheses, test them sequentially
   - Stop testing when first hypothesis reproduces the bug
   - Mark successful hypothesis in results
   - Update investigation status

3. Create `/app/components/HypothesisTester.tsx`:

   - Component that shows testing progress
   - Displays results for each hypothesis
   - Highlights successful reproduction
   - Shows test output/logs

4. Update results page:
   - Show which hypothesis successfully reproduced the bug
   - Display test results for all hypotheses
   - Update reproduction steps based on successful hypothesis

**Important:**

- Handle test script execution errors
- Timeout long-running tests
- Parse test output to detect error reproduction
- Store test results in investigation state

**Success Criteria:**

- Hypotheses are tested automatically
- Successful reproduction is detected
- Test results are displayed clearly
- Investigation flow includes testing step

---

## PROMPT 10 (OPTIONAL): Additional Polish & Features

**Context:** You have a complete MVP. Add final touches and optional features.

**Your Task:**

1. Add reproduction steps generator:

   - Create `/app/lib/ai/reproductionStepsGenerator.ts`:
     - Uses OpenAI to generate markdown reproduction guide
     - Includes: title, summary, steps, expected/actual results, root cause, quick fix, proper fix
   - Display in results page
   - Add "Download as Markdown" button

2. Add investigation history:

   - Store investigations in localStorage (for MVP)
   - Create `/app/app/history/page.tsx`:
     - List of previous investigations
     - Quick access to results
     - Re-run capability

3. Add shareable links:

   - Generate unique URLs for investigations
   - Make investigations accessible via link
   - Add expiration (24 hours for MVP)

4. Add Galileo integration (if time permits):

   - Track AI reasoning steps
   - Show confidence scores in UI
   - Display AI quality metrics
   - Add trust indicators

5. Final UI polish:
   - Add smooth page transitions
   - Improve animations
   - Add keyboard shortcuts
   - Enhance accessibility (ARIA labels, focus management)
   - Add dark/light mode toggle (optional)

**Important:**

- Don't break existing functionality
- Test all new features thoroughly
- Ensure backward compatibility
- Keep performance optimal

**Success Criteria:**

- All optional features work correctly
- UI is polished and professional
- No regressions in existing features
- Ready for demo and judging

---

## Notes for AI Agent

1. **Always build incrementally** - Each prompt builds on the previous one. Don't skip ahead.

2. **Test as you go** - After completing each prompt, test the functionality before moving to the next.

3. **Handle errors gracefully** - Always include error handling, user-friendly error messages, and fallbacks.

4. **Use TypeScript strictly** - No `any` types. Define proper interfaces for all data structures.

5. **Follow Next.js 14 conventions** - Use App Router patterns, Server Components by default, Client Components when needed.

6. **Maintain the detective theme** - Keep the noir aesthetic consistent throughout (dark backgrounds, gold accents).

7. **Prioritize MVP features** - Focus on prompts 1-7 first. Prompts 8-10 are enhancements.

8. **Document your code** - Add comments for complex logic, especially AI prompt engineering.

9. **Environment variables** - Always use environment variables for API keys and configuration.

10. **Mobile-first** - Ensure everything works on mobile devices.

---

## Integration Checklist

After completing all prompts, verify:

- [ ] Form submission works end-to-end
- [ ] Stack trace parsing is accurate
- [ ] Error categorization works
- [ ] Code flow analysis produces valid paths
- [ ] Daytona sandbox creation works
- [ ] Hypotheses are generated correctly
- [ ] Results page displays all data
- [ ] Real-time progress updates work
- [ ] Sandbox URL is accessible
- [ ] UI is polished and responsive
- [ ] Error handling is comprehensive
- [ ] TypeScript has no errors
- [ ] Application builds successfully
- [ ] Demo scenario works smoothly

---

## Demo Preparation

Before demo:

1. Test with a real bug scenario
2. Prepare backup demo data
3. Test all API integrations
4. Verify sandbox creation works
5. Practice the demo flow
6. Prepare answers for judge questions
7. Ensure UI looks professional
8. Test on different screen sizes
9. Have error recovery plan ready
10. Time your demo (aim for 3 minutes)

---

**Good luck building StackTrace Sherlock! 🕵️**
