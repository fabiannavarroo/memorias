import type { CSSProperties } from "react";
const paths = {
  book: "M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4z M20 4h-4a3 3 0 0 0-3 3v14a4 4 0 0 1 4-3h3z",
  documents: "M8 3h8l4 4v14H8z M16 3v5h4 M4 7v14",
  plus: "M12 5v14 M5 12h14",
  search: "M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  trash: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
  arrow: "M19 12H5 M11 6l-6 6 6 6",
  upload: "M12 16V3 M7 8l5-5 5 5 M4 15v6h16v-6",
  download: "M12 3v13 M7 11l5 5 5-5 M4 16v5h16v-5",
  check: "M5 12l4 4L19 6",
  chevron: "M7 10l5 5 5-5",
  more: "M5 12h.01 M12 12h.01 M19 12h.01",
  shield: "M12 3l8 3v6c0 5-8 9-8 9S4 17 4 12V6z M8 12l3 3 5-6",
  close: "M6 6l12 12 M6 18L18 6",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  settings: "M4 7h16 M4 17h16 M8 4v6 M16 14v6",
  undo: "M9 5L3 10l6 5 M3 10h11a6 6 0 0 1 0 12",
  redo: "M15 5l6 5-6 5 M21 10H10a6 6 0 0 0 0 12",
  list: "M9 6h12 M9 12h12 M9 18h12 M3 6h1 M3 12h1 M3 18h1",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  copy: "M8 8h12v13H8z M16 8V3H3v13h5",
  university: "M3 9l9-5 9 5 M5 9v9 M9 9v9 M15 9v9 M19 9v9 M3 20h18",
  palette:
    "M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-1.4 1-2 2.3-2H19a2 2 0 0 0 2-2 9 9 0 0 0-9-9z M7.5 11h.01 M10.5 7.5h.01 M15 7.5h.01",
  save: "M5 3h11l3 3v15H5z M8 3v6h8V3 M8 21v-7h8v7",
  restore: "M3 10a9 9 0 1 1 0 5 M3 4v6h6 M12 7v5l3 2",
} as const;
export function Icon({
  name,
  size = 18,
  style,
}: {
  name: keyof typeof paths;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
