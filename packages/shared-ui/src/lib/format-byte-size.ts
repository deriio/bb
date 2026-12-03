import { t } from "@bb/i18n";

const BYTES_PER_UNIT = 1024;

export function formatByteSize(bytes: number): string {
  if (bytes < BYTES_PER_UNIT) {
    return t("sharedUi.byteSize.bytes", "{value} B", { value: bytes });
  }
  const kb = bytes / BYTES_PER_UNIT;
  if (kb < BYTES_PER_UNIT) {
    return t("sharedUi.byteSize.kilobytes", "{value} KB", {
      value: kb < 10 ? kb.toFixed(1) : Math.round(kb),
    });
  }
  const mb = kb / BYTES_PER_UNIT;
  if (mb < BYTES_PER_UNIT) {
    return t("sharedUi.byteSize.megabytes", "{value} MB", {
      value: mb < 10 ? mb.toFixed(1) : Math.round(mb),
    });
  }
  const gb = mb / BYTES_PER_UNIT;
  return t("sharedUi.byteSize.gigabytes", "{value} GB", {
    value: gb < 10 ? gb.toFixed(1) : Math.round(gb),
  });
}
