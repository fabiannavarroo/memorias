import { createContext } from "react";
import type { ReferenceContext } from "../scholarly/model.js";
export const ScholarlyContext = createContext<ReferenceContext | null>(null);
