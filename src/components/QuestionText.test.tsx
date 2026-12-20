import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CardContent, InlineCodeText, QuestionText } from "./QuestionText";

describe("QuestionText", () => {
  it("renders inline backticks as code and keeps code blocks below the question", () => {
    const { container } = render(
      <QuestionText
        text={"What is the output of: {x for x in range(6) if x % 2 != 0}?"}
      />,
    );
    expect(container.firstElementChild?.tagName).toBe("DIV");
    const children = Array.from(container.firstElementChild?.children ?? []);
    expect(children).toHaveLength(2);
    expect(children[0]?.textContent).toBe("What is the output of?");
    const block = children[1] as HTMLElement;
    expect(block).toHaveAttribute("data-code-block");
    expect(block.querySelector("pre code")?.textContent).toBe(
      "{x for x in range(6) if x % 2 != 0}",
    );
    expect(block.textContent).toContain("python");
  });

  it("renders multiline code with preserved indentation", () => {
    const { container } = render(
      <QuestionText
        text={
          "Trace the code:\n\nfor i in range(3):\n    print(i)\n\nChoose one."
        }
      />,
    );
    const pre = container.querySelector("pre");
    expect(pre?.textContent).toBe("for i in range(3):\n    print(i)");
    expect(screen.getByText("Trace the code:")).toBeInTheDocument();
    expect(screen.getByText("Choose one.")).toBeInTheDocument();
  });

  it("formats inline identifiers as code without showing backticks", () => {
    render(
      <QuestionText text={"A `Warrior` class inherits `GameCharacter`."} />,
    );
    expect(screen.getByText("Warrior").tagName).toBe("CODE");
    expect(screen.getByText("GameCharacter").tagName).toBe("CODE");
    expect(document.body.textContent).not.toContain("`");
  });

  it("renders inline code statements in a block below the question", () => {
    const { container } = render(
      <QuestionText
        text={"Why does `setNull(int *p) { free(p); p = NULL; }` fail?"}
      />,
    );
    expect(
      screen.getByText("Why does the code below fail?"),
    ).toBeInTheDocument();
    expect(container.querySelector("pre code")?.textContent).toBe(
      "setNull(int *p) { free(p); p = NULL; }",
    );
  });

  it("renders inline code inside options and explanations", () => {
    render(<InlineCodeText text={'Use `sys.argv` for arguments.'} />);
    expect(screen.getByText("sys.argv").tagName).toBe("CODE");
    expect(screen.getByText(/for arguments/)).toBeInTheDocument();
  });

  it("formats flattened flashcard code into indented lines", () => {
    const { container } = render(
      <CardContent text="What is printed? total = 0 for value in [2, 4, 6]: total += value print(total)" />,
    );
    expect(screen.getByText("What is printed?")).toBeInTheDocument();
    expect(container.querySelector("pre code")?.textContent).toBe(
      "total = 0\nfor value in [2, 4, 6]:\n    total += value\nprint(total)",
    );
  });

  it("renders flashcard text with code blocks", () => {
    const { container } = render(
      <CardContent
        text={"What does this return?<br>def f():<br>    return 1"}
      />,
    );
    expect(screen.getByText("What does this return?")).toBeInTheDocument();
    expect(container.querySelector("pre code")?.textContent).toBe(
      "def f():\n    return 1",
    );
  });

  it("extracts code blocks from flashcard HTML below the question", () => {
    const { container } = render(
      <CardContent
        html={
          "<p>Read the code:</p><pre><code class=\"language-c\">int main() {\n    return 0;\n}</code></pre>"
        }
        text={"Read the code:\nint main() {\n    return 0;\n}"}
      />,
    );
    expect(screen.getByText("Read the code:")).toBeInTheDocument();
    const block = container.querySelector("[data-code-block]");
    expect(block).not.toBeNull();
    expect(block?.querySelector("pre code")?.textContent).toBe(
      "int main() {\n    return 0;\n}",
    );
    expect(block?.textContent).toContain("c");
  });
});
