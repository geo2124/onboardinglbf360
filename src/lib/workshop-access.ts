export const SESSION_COMPLETE_MESSAGE = "this session is complete, thank you for your attendance.";
export const ACCESS_TERMINATED_MESSAGE = "Your access to this workshop has been terminated.";

export type WorkshopAccessState = "active" | "completed" | "revoked";

export function workshopAccessState(status: string, accessRevoked: boolean): WorkshopAccessState {
  if (status !== "active") return "completed";
  return accessRevoked ? "revoked" : "active";
}

export function requireActiveWorkshop(state: WorkshopAccessState): void {
  if (state === "completed") throw new Error(SESSION_COMPLETE_MESSAGE);
  if (state === "revoked") throw new Error(ACCESS_TERMINATED_MESSAGE);
}