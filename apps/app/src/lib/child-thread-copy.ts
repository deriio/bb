import { tp } from "@bb/i18n";

export const CHILD_THREAD_NOUN = "child thread";

export function childThreadNoun(count: number): string {
  return tp("appLib.childThread.noun", count, {
    one: "child thread",
    other: "child threads",
  });
}

export function formatChildThreadCount(count: number): string {
  return tp(
    "appLib.childThread.count",
    count,
    {
      one: "{count} child thread",
      other: "{count} child threads",
    },
    { count },
  );
}
