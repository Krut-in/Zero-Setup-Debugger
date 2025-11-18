/**
 * Investigation Store
 * 
 * In-memory store for investigations (MVP only).
 * In production, this would be replaced with a database (e.g., PostgreSQL, MongoDB).
 * 
 * NOTE: Data is lost on server restart. For production, implement persistent storage.
 */
import type { Investigation } from "@/app/types/investigation"

const investigations = new Map<string, Investigation>()

/**
 * Store a new investigation
 * @param investigation - The investigation object to store
 */
export function storeInvestigation(investigation: Investigation): void {
  investigations.set(investigation.id, investigation)
}

/**
 * Retrieve an investigation by ID
 * @param id - The investigation ID
 * @returns The investigation object or undefined if not found
 */
export function getInvestigation(id: string): Investigation | undefined {
  return investigations.get(id)
}

/**
 * Update the status of an investigation
 * @param id - The investigation ID
 * @param status - The new status to set
 */
export function updateInvestigationStatus(
  id: string,
  status: Investigation["status"]
): void {
  const investigation = investigations.get(id)
  if (!investigation) {
    console.warn(`Investigation ${id} not found when updating status to ${status}`)
    return
  }
  investigation.status = status
  investigations.set(id, investigation)
}

/**
 * Update multiple fields of an investigation
 * @param id - The investigation ID
 * @param updates - Partial investigation object with fields to update
 */
export function updateInvestigation(
  id: string,
  updates: Partial<Investigation>
): void {
  const investigation = investigations.get(id)
  if (!investigation) {
    console.warn(`Investigation ${id} not found when applying updates`)
    return
  }
  Object.assign(investigation, updates)
  investigations.set(id, investigation)
}

/**
 * Get all stored investigations
 * @returns Array of all investigations
 */
export function getAllInvestigations(): Investigation[] {
  return Array.from(investigations.values())
}

