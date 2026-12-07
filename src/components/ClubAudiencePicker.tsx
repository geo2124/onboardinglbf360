import { Checkbox } from "@/components/ui/checkbox";
import { MEN_DIVISIONS, WOMEN_DIVISIONS } from "@/lib/session-audience";

export function ClubAudiencePicker({ men, women, onMenChange, onWomenChange }: {
  men: string | null; women: string | null; onMenChange: (value: string | null) => void; onWomenChange: (value: string | null) => void;
}) {
  return <fieldset className="space-y-3 rounded-lg border p-3">
    <legend className="px-1 text-sm font-semibold">Club genders &amp; divisions</legend>
    {([{ label: "Men", value: men, change: onMenChange, options: MEN_DIVISIONS }, { label: "Women", value: women, change: onWomenChange, options: WOMEN_DIVISIONS }]).map(({ label, value, change, options }) => (
      <div key={label} className="space-y-2">
        <label className="flex items-center gap-2 text-sm font-medium"><Checkbox checked={value !== null} onCheckedChange={(checked) => change(checked ? "" : null)} />{label}</label>
        {value !== null && <div className="space-y-2"><p className="text-xs text-muted-foreground">Select one or multiple {label.toLowerCase()} divisions.</p><div className="flex flex-wrap gap-3">{options.map((division) => <label key={division} className="flex items-center gap-1.5 rounded-md border p-2 text-sm"><Checkbox aria-label={`${label} ${division}`} checked={parseDivisionInput(value).includes(division)} onCheckedChange={(checked) => { const selected = parseDivisionInput(value); change((checked ? [...selected, division] : selected.filter((d) => d !== division)).join(", ")); }} />{division}</label>)}</div></div>}
      </div>
    ))}
  </fieldset>;
}
export function parseDivisionInput(value: string | null) { return [...new Set((value ?? "").split(",").map((v) => v.trim()).filter(Boolean))]; }