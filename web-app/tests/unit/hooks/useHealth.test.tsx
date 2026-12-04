import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { useHealth } from "../../../src/hooks/useHealth";
import { ServicesProvider } from "../../../src/services/ServicesContext";
import type { Services } from "../../../src/services/types";
import { fakeServices } from "../support/render";

function wrapper(services: Services) {
  const client = new QueryClient();
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ServicesProvider>
  );
}

describe("useHealth", () => {
  it("returns the health service's answer", async () => {
    const services: Services = fakeServices({
      health: { check: () => Promise.resolve({ status: "OK", stage: "PROD" }) },
    });
    const { result } = renderHook(() => useHealth(), { wrapper: wrapper(services) });
    await waitFor(() => {
      expect(result.current.data).toEqual({ status: "OK", stage: "PROD" });
    });
  });

  it("surfaces a failure without retrying", async () => {
    let calls = 0;
    const services: Services = fakeServices({
      health: {
        check: () => {
          calls += 1;
          return Promise.reject(new Error("down"));
        },
      },
    });
    const { result } = renderHook(() => useHealth(), { wrapper: wrapper(services) });
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(calls).toBe(1);
  });
});
