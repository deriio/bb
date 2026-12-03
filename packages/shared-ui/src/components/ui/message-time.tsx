import { formatDate, formatDateTime, formatTime, t } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";

function formatMessageDay(date: Date, now: Date): string {
  if (date.toDateString() === now.toDateString()) {
    return t("sharedUi.messageTime.today", "Today");
  }
  return formatDate(date, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

function formatClockTime(date: Date): string {
  return formatTime(date, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatShortMessageTime(timestamp: number, now: Date): string {
  const date = new Date(timestamp);
  const time = formatClockTime(date);
  return date.toDateString() === now.toDateString()
    ? time
    : `${formatMessageDay(date, now)}, ${time}`;
}

export function formatDayMessageTime(timestamp: number, now: Date): string {
  const date = new Date(timestamp);
  return `${formatMessageDay(date, now)}, ${formatClockTime(date)}`;
}

export function MessageTime({
  timestamp,
  label,
  className,
}: {
  timestamp: number;
  label: string;
  className?: string;
}) {
  const { locale } = useTranslation();
  const date = new Date(timestamp);
  return (
    <time
      className={className}
      dateTime={date.toISOString()}
      title={formatDateTime(
        date,
        {
          dateStyle: "full",
          timeStyle: "long",
        },
        locale,
      )}
    >
      {label}
    </time>
  );
}
