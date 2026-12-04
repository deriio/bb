export function TimelineReasoningDetail({ text }: { text: string }) {
  return (
    <div className="max-h-80 overflow-auto whitespace-pre-wrap break-words ms-1.5 rounded-r-lg border-l-2 border-primary/35 bg-surface-recessed/35 py-2 pl-3.5 pr-3 text-sm leading-relaxed text-muted-foreground">
      {text}
    </div>
  );
}
