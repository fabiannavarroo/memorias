import { useContext } from "react";
import { ScholarlyContext } from "../ui/ScholarlyContext.js";
/**
 * Quita o vuelve a poner «Figura N.» / «Tabla N.» en un elemento concreto.
 * Solo aparece cuando la numeración de figuras y tablas está activada.
 */
export default function NumberToggle({
  kind,
  unnumbered,
  onChange,
}: {
  kind: "figure" | "table";
  unnumbered: boolean;
  onChange: (unnumbered: boolean) => void;
}) {
  const context = useContext(ScholarlyContext);
  if (!context?.settings.numberObjects) return null;
  const name = kind === "table" ? "Tabla" : "Figura";
  return (
    <button
      type="button"
      title={
        unnumbered
          ? `Volver a numerar como «${name} N.»`
          : `Quitar «${name} N.» solo de este elemento`
      }
      onClick={() => onChange(!unnumbered)}
    >
      {unnumbered ? "Poner número" : "Quitar número"}
    </button>
  );
}
