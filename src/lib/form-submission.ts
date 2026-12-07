export const FORM_LOCKED_MESSAGE = "This form has been submitted. Your facilitator must reopen it before you can update it.";

export function requireEditableResponse(response: { reopened_at: string | null } | null) {
  if (response && !response.reopened_at) throw new Error(FORM_LOCKED_MESSAGE);
}