// A town-or-district picker built from the shared list in src/lib/areas.ts.
import { GRENADINES_AREAS, MAINLAND_AREAS, PARISH_AREAS, canonicalArea } from "@/lib/areas";

export function AreaSelect({ id, name = "area", label, defaultValue, error, hint }: { id: string; name?: string; label: string; defaultValue?: string; error?: string; hint?: string }) {
  const listed = canonicalArea(defaultValue);
  // An old address typed before the list existed: keep showing what was typed until the person picks from the list.
  const unlisted = defaultValue?.trim() && !listed ? defaultValue.trim() : null;
  return (
    <div className="mb-4 flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        name={name}
        required
        defaultValue={listed ?? unlisted ?? ""}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className={`h-12 rounded-lg border bg-white px-3 text-base ${error ? "border-red-500" : "border-line"}`}
      >
        <option value="" disabled>
          Choose…
        </option>
        {unlisted && <option value={unlisted}>{unlisted} (not on the list: please choose again)</option>}
        <optgroup label="St. Vincent">
          {MAINLAND_AREAS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </optgroup>
        <optgroup label="The Grenadines">
          {GRENADINES_AREAS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </optgroup>
        <optgroup label="Parish (if your town isn't listed)">
          {PARISH_AREAS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </optgroup>
      </select>
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-mute">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
