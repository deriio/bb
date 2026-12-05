import { createContext, useContext } from "react";

export const BentoCompassActiveContext = createContext(false);

export function useIsBentoCompassActive(): boolean {
  return useContext(BentoCompassActiveContext);
}
