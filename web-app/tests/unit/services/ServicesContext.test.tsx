import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ServicesProvider, useServices } from "../../../src/services/ServicesContext";
import { createMemoryServices } from "../../../src/services/memory/createMemoryServices";

describe("ServicesContext", () => {
  it("provides the services to hooks", () => {
    const services = createMemoryServices();
    const { result } = renderHook(() => useServices(), {
      wrapper: ({ children }) => (
        <ServicesProvider services={services}>{children}</ServicesProvider>
      ),
    });
    expect(result.current).toBe(services);
  });

  it("fails clearly without a provider", () => {
    expect(() => renderHook(() => useServices())).toThrow("useServices needs a ServicesProvider.");
  });
});
