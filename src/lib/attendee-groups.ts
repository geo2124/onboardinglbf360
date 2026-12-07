export type AttendeeGroup = "employees" | "clubs";
export type GroupFilter = "all" | AttendeeGroup;
export function groupLabel(group: string) { return group === "employees" ? "Employees" : "Club representatives"; }
export function groupRecipients(attendees: readonly { id: string; attendee_group?: string }[], group: AttendeeGroup) {
  return attendees.filter((a) => a.attendee_group === group).map((a) => a.id);
}
export function matchesGroup(attendee: { attendee_group: string }, filter: GroupFilter) { return filter === "all" || attendee.attendee_group === filter; }
export function materialMatchesGroup(recipientIds: string[] | null, attendees: readonly { id: string; attendee_group: string }[], filter: GroupFilter) {
  return filter === "all" || recipientIds === null || attendees.some((a) => a.attendee_group === filter && recipientIds.includes(a.id));
}