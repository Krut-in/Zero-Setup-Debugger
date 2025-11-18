"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"

const formSchema = z.object({
  stackTrace: z.string().min(1, "Stack trace is required"),
  repoUrl: z.string().url("Must be a valid URL").refine(
    (url) => url.includes("github.com"),
    "Must be a GitHub repository URL"
  ),
  branch: z.string().min(1, "Branch name is required"),
  userJourney: z.string().optional(),
  environment: z.string().optional(),
})

type FormData = z.infer<typeof formSchema>

export function BugSubmissionForm() {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  
  const [formData, setFormData] = useState<FormData>({
    stackTrace: "",
    repoUrl: "",
    branch: "main",
    userJourney: "",
    environment: "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})
    setIsSubmitting(true)

    try {
      // Validate form data
      const validatedData = formSchema.parse(formData)

      // Submit to API
      const response = await fetch("/api/investigate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validatedData),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to create investigation")
      }

      const data = await response.json()
      const investigationId = data.investigationId
      
      if (!investigationId || typeof investigationId !== "string") {
        throw new Error("Invalid response from server: missing investigation ID")
      }
      
      // Redirect to results page
      router.push(`/results/${investigationId}`)
    } catch (error) {
      if (error instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {}
        error.errors.forEach((err) => {
          if (err.path[0]) {
            fieldErrors[err.path[0].toString()] = err.message
          }
        })
        setErrors(fieldErrors)
      } else {
        setErrors({ submit: error instanceof Error ? error.message : "An error occurred" })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    // Clear error for this field when user starts typing
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev }
        delete newErrors[name]
        return newErrors
      })
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl mx-auto">
      <div className="space-y-2">
        <Label htmlFor="stackTrace" className="text-[#f5f5f5]">
          Stack Trace <span className="text-red-400">*</span>
        </Label>
        <Textarea
          id="stackTrace"
          name="stackTrace"
          value={formData.stackTrace}
          onChange={handleChange}
          placeholder="Paste your stack trace here..."
          className="min-h-[200px] bg-[#1a1a1a] border-[#333] text-[#f5f5f5] placeholder:text-[#666] focus:border-[#d4af37]"
          required
        />
        {errors.stackTrace && (
          <p className="text-sm text-red-400">{errors.stackTrace}</p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <Label htmlFor="repoUrl" className="text-[#f5f5f5]">
            GitHub Repository URL <span className="text-red-400">*</span>
          </Label>
          <Input
            id="repoUrl"
            name="repoUrl"
            type="url"
            value={formData.repoUrl}
            onChange={handleChange}
            placeholder="https://github.com/owner/repo"
            className="bg-[#1a1a1a] border-[#333] text-[#f5f5f5] placeholder:text-[#666] focus:border-[#d4af37]"
            required
          />
          {errors.repoUrl && (
            <p className="text-sm text-red-400">{errors.repoUrl}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="branch" className="text-[#f5f5f5]">
            Branch <span className="text-red-400">*</span>
          </Label>
          <Input
            id="branch"
            name="branch"
            type="text"
            value={formData.branch}
            onChange={handleChange}
            placeholder="main"
            className="bg-[#1a1a1a] border-[#333] text-[#f5f5f5] placeholder:text-[#666] focus:border-[#d4af37]"
            required
          />
          {errors.branch && (
            <p className="text-sm text-red-400">{errors.branch}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="userJourney" className="text-[#f5f5f5]">
          User Journey (Optional)
        </Label>
        <Textarea
          id="userJourney"
          name="userJourney"
          value={formData.userJourney}
          onChange={handleChange}
          placeholder="Describe what the user did: e.g., 'Clicked login → entered email → clicked submit'"
          className="min-h-[100px] bg-[#1a1a1a] border-[#333] text-[#f5f5f5] placeholder:text-[#666] focus:border-[#d4af37]"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="environment" className="text-[#f5f5f5]">
          Environment Info (Optional)
        </Label>
        <Input
          id="environment"
          name="environment"
          type="text"
          value={formData.environment}
          onChange={handleChange}
          placeholder="Browser, OS, etc."
          className="bg-[#1a1a1a] border-[#333] text-[#f5f5f5] placeholder:text-[#666] focus:border-[#d4af37]"
        />
      </div>

      {errors.submit && (
        <div className="p-4 bg-red-900/20 border border-red-500/50 rounded-md">
          <p className="text-sm text-red-400">{errors.submit}</p>
        </div>
      )}

      <Button
        type="submit"
        disabled={isSubmitting}
        className="w-full bg-[#d4af37] hover:bg-[#b8941f] text-[#0f0f0f] font-semibold py-6 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Investigating...
          </>
        ) : (
          "🕵️ Start Investigation"
        )}
      </Button>
    </form>
  )
}

