import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { LetterCard } from "../../../../src/components/library/LetterCard";

describe("LetterCard", () => {
  it("names an untitled letter and offers no move without folders", () => {
    render(
      <MemoryRouter>
        <LetterCard
          letter={{
            id: "l1",
            title: "",
            preview: "Hello",
            fontFamily: "Caveat",
            createdTimestamp: 1,
            lastModifiedTimestamp: 2,
            share: { shareType: "DRAFT", authorization: "PRIVATE", locked: false },
          }}
          badge={{ label: "Draft", tone: "neutral" }}
          folders={[]}
          sortBy="edited"
          onMove={() => undefined}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Untitled letter" })).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/write/l1");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
