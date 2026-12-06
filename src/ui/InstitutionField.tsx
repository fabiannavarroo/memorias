import { UNIVERSITIES, type InstitutionId } from "../institutions/catalog.js";
export default function InstitutionField({
  value,
  onChange,
}: {
  value: InstitutionId;
  onChange: (value: InstitutionId) => void;
}) {
  return (
    <label className="field compact">
      Seleccionar universidad
      <select
        aria-label="Seleccionar universidad"
        value={value}
        onChange={(e) => onChange(e.target.value as InstitutionId)}
      >
        <option value="custom">Otra institución / nombre propio</option>
        <optgroup label="Universidades públicas de Madrid">
          {UNIVERSITIES.map((u) => (
            <option key={u.id} value={u.id}>
              {u.shortName} · {u.name}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}
