export function attendanceTotals(attendees: readonly { attendance_status: string; presence_confirmed?: boolean }[]) {
  return {
    total: attendees.length,
    present: attendees.filter((a) => a.attendance_status === "present").length,
    absent: attendees.filter((a) => a.attendance_status === "absent").length,
    leftEarly: attendees.filter((a) => a.attendance_status === "left_early").length,
    pending: attendees.filter((a) => a.attendance_status === "pending").length,
    confirmed: attendees.filter((a) => a.presence_confirmed).length,
  };
}