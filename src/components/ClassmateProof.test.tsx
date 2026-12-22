import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ClassmateProof } from "./ClassmateProof";

describe("ClassmateProof", () => {
  it("shows only names, section, and remaining linked count", () => {
    render(
      <ClassmateProof
        preview={{
          names: ["Aarav Sharma", "Priya Nair", "Rohan Rao"],
          total: 9,
          section_label: "MCA · CSE · A",
        }}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "9 classmates from your division have already linked PESU Academy.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Aarav Sharma")).toBeInTheDocument();
    expect(screen.getByText("Priya Nair")).toBeInTheDocument();
    expect(screen.getByText("Rohan Rao")).toBeInTheDocument();
    expect(screen.getByText("+6 more in your division")).toBeInTheDocument();
    expect(screen.getByText("MCA · CSE · A")).toBeInTheDocument();
    expect(screen.queryByText(/SRN|attendance %|linked \d/i)).not.toBeInTheDocument();
  });

  it("uses singular wording when one classmate has linked", () => {
    render(
      <ClassmateProof
        preview={{ names: ["Aarav Sharma"], total: 1, section_label: null }}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "1 classmate from your division has already linked PESU Academy.",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/more$/)).not.toBeInTheDocument();
  });

  it("renders nothing when there are no linked classmates to show", () => {
    const { container } = render(
      <ClassmateProof preview={{ names: [], total: 0, section_label: null }} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
