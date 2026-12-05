import { atomWithStorage } from "jotai/utils";

export const bentoWorkspaceEnabledAtom = atomWithStorage<boolean>(
  "bb.bento.enabled",
  true,
  undefined,
  { getOnInit: true },
);
