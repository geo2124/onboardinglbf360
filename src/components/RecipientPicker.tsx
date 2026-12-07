import { Button } from "@/components/ui/button";
import { groupRecipients, groupLabel } from "@/lib/attendee-groups";

export interface RecipientAttendee { id: string; full_name: string; email: string; attendee_group?: string }

export function RecipientPicker({ attendees, value, onChange }: {
  attendees: RecipientAttendee[];
  value: string[] | null;
  onChange: (value: string[] | null) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-2 rounded-lg border p-3">
      <legend className="px-1 text-sm font-semibold">Recipients</legend>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={value === null ? "default" : "outline"} aria-pressed={value === null} onClick={() => onChange(null)}>
          All attendees ({attendees.length})
        </Button>
        <Button type="button" size="sm" variant={value !== null ? "default" : "outline"} aria-pressed={value !== null} onClick={() => onChange(value ?? [])}>
          Selected attendees
        </Button>
        {(["employees", "clubs"] as const).map((group) => {
          const ids = groupRecipients(attendees, group);
          return <Button key={group} type="button" size="sm" variant="outline" disabled={!ids.length} onClick={() => onChange(ids)}>{groupLabel(group)} ({ids.length})</Button>;
        })}
      </div>
      <p className="text-xs text-muted-foreground">Group buttons select everyone currently in that group. You can adjust individual recipients below.</p>
      {value !== null && (
        <>
          <p className="text-xs text-muted-foreground">Choose one or more attendees · {value.length} selected</p>
          <div className="max-h-48 space-y-1 overflow-y-auto">
            {attendees.map((a) => (
              <label key={a.id} className="flex min-w-0 cursor-pointer items-start gap-2 rounded-md p-2 text-sm hover:bg-muted">
                <input type="checkbox" className="mt-1 shrink-0 accent-primary" checked={value.includes(a.id)} onChange={(e) => onChange(e.target.checked ? [...value, a.id] : value.filter((id) => id !== a.id))} />
                <span className="min-w-0 break-words"><span className="font-medium">{a.full_name}</span><span className="block text-xs text-muted-foreground">{a.email}</span></span>
              </label>
            ))}
          </div>
          {!attendees.length && <p className="text-xs text-muted-foreground">Add attendees to the session first.</p>}
          {!value.length && <p className="text-xs text-destructive">Select at least one attendee before sending.</p>}
        </>
      )}
    </fieldset>
  );
}