import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useAutosave } from "../../../src/hooks/useLetterEditing";
import { createMemoryServices } from "../../../src/services/memory/createMemoryServices";
import { ServicesProvider } from "../../../src/services/ServicesContext";

describe("useAutosave", () => {
  it("creates a letter with defaults for the fields not yet set, and reports its id", async () => {
    const services = createMemoryServices();
    await services.auth.signInAs({ id: "dev-author", email: "a@x.co", label: "a", tier: "USER" });
    const create = vi.spyOn(services.letters, "create");
    const onCreated = vi.fn();
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ServicesProvider services={services}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </ServicesProvider>
    );
    const { result } = renderHook(
      () => useAutosave(undefined, 0, { restored: undefined, onCreated }),
      { wrapper },
    );
    act(() => {
      result.current.saver.change({ stationeryKey: "alphabet/A.png" });
    });
    await act(() => result.current.saver.flush());
    expect(create).toHaveBeenCalledWith({
      title: "",
      content: { version: 1, blocks: [{ type: "paragraph", align: "LEFT", runs: [] }] },
      fontFamily: "La Belle Aurore",
      stationeryKey: "alphabet/A.png",
    });
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith("memory-letter-1");
    });
    window.dispatchEvent(new Event("online"));
  });
});
