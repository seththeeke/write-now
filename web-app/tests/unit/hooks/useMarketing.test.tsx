import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import {
  usePublicStats,
  useSendContact,
  useStationeryCatalog,
} from "../../../src/hooks/useMarketing";
import { createMemoryContactService } from "../../../src/services/memory/memoryCatalogService";
import { ServicesProvider } from "../../../src/services/ServicesContext";
import { fakeServices } from "../support/render";

describe("marketing hooks", () => {
  it("read the catalog and stats, and send a contact message", async () => {
    const contact = createMemoryContactService();
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ServicesProvider services={fakeServices({ contact })}>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </ServicesProvider>
    );
    const { result } = renderHook(
      () => ({ catalog: useStationeryCatalog(), stats: usePublicStats(), send: useSendContact() }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.catalog.isSuccess && result.current.stats.isSuccess).toBe(true);
    });
    expect(result.current.stats.data?.lettersWritten).toBe(1280);
    await act(async () => {
      await result.current.send.mutateAsync({
        name: "Ada",
        email: "ada@example.com",
        message: "Hi",
      });
    });
    expect(contact.sent).toHaveLength(1);
  });
});
