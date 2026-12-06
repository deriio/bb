// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@bb/shared-ui/tooltip";
import { BentoThreadHandoffButton } from "./BentoThreadHandoffButton";

const openNewThreadMock = vi.hoisted(() => vi.fn());
const sendMessageMutateMock = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/useOpenNewThread", () => ({
  useOpenNewThread: () => openNewThreadMock,
}));

vi.mock("@/hooks/mutations/thread-runtime-mutations", () => ({
  useSendThreadMessage: () => ({
    mutate: sendMessageMutateMock,
    isPending: false,
  }),
}));

vi.mock("@/hooks/queries/thread-queries", () => ({
  useThread: () => ({
    data: {
      id: "thr_active_1",
      projectId: "proj_alpha",
      title: "Рефакторинг API",
    },
  }),
}));

vi.mock("@/hooks/queries/thread-panel-queries", () => ({
  useThreadTimeline: () => ({
    data: {
      contextWindowUsage: {
        usedTokens: 64_000,
        contextWindowTokens: 200_000,
      },
      rows: [
        {
          id: "m1",
          kind: "conversation",
          role: "user",
          text: "Перевести авторизацию на новый протокол",
        },
        {
          id: "m2",
          kind: "conversation",
          role: "assistant",
          text: "Этап 1 завершён, тесты зелёные. Осталось подключить refresh-токен.",
        },
      ],
    },
  }),
}));

afterEach(() => {
  cleanup();
  openNewThreadMock.mockReset();
  sendMessageMutateMock.mockReset();
});

describe("BentoThreadHandoffButton", () => {
  it("highlights context percentage at >= 25% and supports Fast and Smart handoff", () => {
    render(
      <TooltipProvider>
        <BentoThreadHandoffButton
          projectId="proj_alpha"
          threadId="thr_active_1"
        />
      </TooltipProvider>,
    );

    expect(screen.getByTestId("bento-handoff-percent").textContent).toBe("32%");

    fireEvent.click(screen.getByTestId("bento-handoff-trigger"));
    fireEvent.click(screen.getByTestId("bento-handoff-fast"));

    expect(openNewThreadMock).toHaveBeenCalledTimes(1);
    const fastCall = openNewThreadMock.mock.calls[0]?.[0];
    expect(fastCall.projectId).toBe("proj_alpha");
    expect(fastCall.initialPrompt).toContain("@thread:thr_active_1");
    expect(fastCall.initialPrompt).toContain("Рефакторинг API");
    expect(fastCall.initialPrompt).not.toContain("Перевести авторизацию");

    fireEvent.click(screen.getByTestId("bento-handoff-trigger"));
    fireEvent.click(screen.getByTestId("bento-handoff-smart"));

    expect(sendMessageMutateMock).toHaveBeenCalledTimes(1);
    expect(sendMessageMutateMock.mock.calls[0]?.[0].id).toBe("thr_active_1");
    expect(sendMessageMutateMock.mock.calls[0]?.[0].input[0].text).toContain(
      "Handoff-бриф",
    );
  });
});
