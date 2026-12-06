import {
  experimental_useRpcQuery,
  type PluginBentoWidgetProps,
} from "@get-bb/plugin-sdk/app";
import { tasksRpcContract } from "../shared/contract.js";

function statusDotColor(status: string): string {
  if (status === "needs_me") return "var(--attention, #f59e0b)";
  if (status === "in_progress") return "var(--success, #22c55e)";
  if (status === "in_review") return "var(--primary, #c7ff2e)";
  return "var(--muted-foreground, #888)";
}

function statusLabel(status: string): string {
  if (status === "needs_me") return "Нужно от меня";
  if (status === "in_progress") return "В работе";
  if (status === "in_review") return "Ревью";
  if (status === "todo") return "К выполнению";
  return "Бэклог";
}

export function TasksBentoWidget({ height }: PluginBentoWidgetProps) {
  const { data, isLoading } = experimental_useRpcQuery({
    contract: tasksRpcContract,
    method: "listTasks",
    input: {
      activeOnly: true,
      sort: "manual",
      limit: 6,
    },
  });

  const tasks = data?.tasks ?? [];

  if (isLoading && !data) {
    return (
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          fontSize: 12,
          color: "var(--muted-foreground)",
        }}
      >
        Загрузка задач...
      </div>
    );
  }

  if (height === 1) {
    const first = tasks[0];
    return (
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          minWidth: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 6, flexShrink: 0 }}>
          <span
            style={{
              fontSize: 22,
              fontWeight: 600,
              lineHeight: 1,
              fontVariantNumeric: "tabular-nums",
              color: "var(--foreground)",
            }}
          >
            {tasks.length}
          </span>
          <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
            активных
          </span>
        </div>
        {first ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: 9999,
                flexShrink: 0,
                backgroundColor: statusDotColor(first.status),
              }}
            />
            <span
              style={{
                fontSize: 12,
                color: "var(--foreground)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {first.key} · {first.title}
            </span>
          </div>
        ) : (
          <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
            Нет открытых задач
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flex: 1,
        flexDirection: "column",
        gap: 8,
        minHeight: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
          <span
            style={{
              fontSize: 24,
              fontWeight: 600,
              lineHeight: 1,
              fontVariantNumeric: "tabular-nums",
              color: "var(--foreground)",
            }}
          >
            {tasks.length}
          </span>
          <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
            активных задач
          </span>
        </div>
      </div>

      {tasks.length === 0 ? (
        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            fontSize: 12,
            color: "var(--muted-foreground)",
          }}
        >
          Все задачи закрыты
        </div>
      ) : (
        <ul
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            margin: 0,
            padding: 0,
            listStyle: "none",
            overflowY: "auto",
            minHeight: 0,
          }}
        >
          {tasks.map((task) => (
            <li
              key={task.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "4px 6px",
                borderRadius: 6,
                backgroundColor: "color-mix(in oklab, var(--ink) 3%, transparent)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 9999,
                    flexShrink: 0,
                    backgroundColor: statusDotColor(task.status),
                  }}
                />
                <span
                  style={{
                    fontSize: 11,
                    fontFamily: "var(--font-mono)",
                    color: "var(--muted-foreground)",
                    flexShrink: 0,
                  }}
                >
                  {task.key}
                </span>
                <span
                  style={{
                    fontSize: 12.5,
                    color: "var(--foreground)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {task.title}
                </span>
              </div>
              <span
                style={{
                  fontSize: 10.5,
                  color: "var(--muted-foreground)",
                  flexShrink: 0,
                }}
              >
                {statusLabel(task.status)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
