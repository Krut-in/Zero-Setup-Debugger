import type { Investigation } from "@/app/types/investigation"

/**
 * In-memory store for investigations (MVP only)
 * In production, this would be replaced with a database
 */
const investigations = new Map<string, Investigation>()

export function storeInvestigation(investigation: Investigation): void {
  investigations.set(investigation.id, investigation)
}

export function getInvestigation(id: string): Investigation | undefined {
  return investigations.get(id)
}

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

export function getAllInvestigations(): Investigation[] {
  return Array.from(investigations.values())
}

