import { describe, expect, it } from "vitest";

import {
  normalizeQuestionText,
  parseQuestion,
  splitHtmlCodeBlocks,
} from "./questionFormat";

const FUNCTION_QUESTION =
  "Consider the following functions:\n\n" +
  "def change(value):\n" +
  "    value = value + 1\n\n" +
  "def update(items):\n" +
  "    items.append(4)\n\n" +
  "number = 10\n" +
  "data = [1, 2, 3]\n" +
  "change(number)\n" +
  "update(data)\n\n" +
  "What are the final values of number and data?";

describe("questionFormat", () => {
  it("leaves plain prose questions untouched", () => {
    const parsed = parseQuestion("What is normalization?");
    expect(parsed.hasCode).toBe(false);
    expect(parsed.segments).toEqual([
      { type: "text", text: "What is normalization?" },
    ]);
  });

  it("extracts multiline raw code with indentation preserved", () => {
    const parsed = parseQuestion(FUNCTION_QUESTION);
    expect(parsed.hasCode).toBe(true);
    expect(parsed.segments).toHaveLength(3);
    expect(parsed.segments[0]).toEqual({
      type: "text",
      text: "Consider the following functions:",
    });
    expect(parsed.segments[1]).toEqual({
      type: "code",
      language: "python",
      code:
        "def change(value):\n" +
        "    value = value + 1\n\n" +
        "def update(items):\n" +
        "    items.append(4)\n\n" +
        "number = 10\n" +
        "data = [1, 2, 3]\n" +
        "change(number)\n" +
        "update(data)",
    });
    expect(parsed.segments[2]).toEqual({
      type: "text",
      text: "What are the final values of number and data?",
    });
  });

  it("extracts fenced code blocks and their language", () => {
    const parsed = parseQuestion(
      "Read the loop.\n\n```python\nfor i in range(3):\n    print(i)\n```\nPick the output.",
    );
    expect(parsed.segments).toEqual([
      { type: "text", text: "Read the loop." },
      {
        type: "code",
        language: "python",
        code: "for i in range(3):\n    print(i)",
      },
      { type: "text", text: "Pick the output." },
    ]);
  });

  it("moves an inline brace expression into a code block below the question", () => {
    const parsed = parseQuestion(
      "What is the output of: {x for x in range(6) if x % 2 != 0}?",
    );
    expect(parsed.segments).toEqual([
      { type: "text", text: "What is the output of?" },
      {
        type: "code",
        language: "python",
        code: "{x for x in range(6) if x % 2 != 0}",
      },
    ]);
  });

  it("moves a backticked code expression after a cue colon into a code block", () => {
    const parsed = parseQuestion(
      "Consider the following expression: `Counter({'red': 4}) + Counter({'red': 3})`. Which result represents the combined counts?",
    );
    expect(parsed.segments).toEqual([
      {
        type: "text",
        text: "Consider the following expression. Which result represents the combined counts?",
      },
      {
        type: "code",
        code: "Counter({'red': 4}) + Counter({'red': 3})",
      },
    ]);
  });

  it("moves a bare expression after a cue colon into a code block", () => {
    const parsed = parseQuestion("What is the output of: 2 + 3 * 4?");
    expect(parsed.segments).toEqual([
      { type: "text", text: "What is the output of?" },
      { type: "code", code: "2 + 3 * 4" },
    ]);
  });

  it("does not mistake relational set notation for code", () => {
    const parsed = parseQuestion(
      "An ENROLLMENT relation has the composite candidate key {StudentID, CourseID}.",
    );
    expect(parsed.hasCode).toBe(false);
    expect(parsed.segments).toEqual([
      {
        type: "text",
        text: "An ENROLLMENT relation has the composite candidate key {StudentID, CourseID}.",
      },
    ]);
  });

  it("normalizes br tags and keeps simple identifiers inline", () => {
    const parsed = parseQuestion(
      "A `Warrior` class extends `GameCharacter`.<br>What happens?",
    );
    expect(parsed.hasCode).toBe(false);
    expect(parsed.hasInlineCode).toBe(true);
    expect(parsed.segments).toEqual([
      {
        type: "text",
        text: "A `Warrior` class extends `GameCharacter`.\nWhat happens?",
      },
    ]);
  });

  it("moves inline code statements into a code block below the question", () => {
    const parsed = parseQuestion(
      "Why does `setNull(int *p) { free(p); p = NULL; }` fail to set the caller's pointer to NULL?",
    );
    expect(parsed.segments).toEqual([
      {
        type: "text",
        text: "Why does the code below fail to set the caller's pointer to NULL?",
      },
      {
        type: "code",
        code: "setNull(int *p) { free(p); p = NULL; }",
      },
    ]);
  });

  it("moves flashcard comprehension and call snippets into code blocks", () => {
    const parsed = parseQuestion(
      "Evaluate `{x for x in range(10) if x % 2 == 0 if x > 4}`.",
    );
    expect(parsed.segments).toEqual([
      { type: "text", text: "Evaluate the code below." },
      {
        type: "code",
        language: "python",
        code: "{x for x in range(10) if x % 2 == 0 if x > 4}",
      },
    ]);
  });

  it("numbers multiple code snippets and lists them below the question", () => {
    const parsed = parseQuestion(
      "What is the result of adding `Counter({'x': 3, 'y': 1})` and `Counter({'x': 2, 'y': 5})`?",
    );
    expect(parsed.segments).toEqual([
      {
        type: "text",
        text: "What is the result of adding code 1 and code 2?",
      },
      {
        type: "code",
        label: "code 1",
        code: "Counter({'x': 3, 'y': 1})",
      },
      {
        type: "code",
        label: "code 2",
        code: "Counter({'x': 2, 'y': 5})",
      },
    ]);
  });

  it("keeps class hierarchy notation and simple identifiers inline", () => {
    const parsed = parseQuestion(
      "A class hierarchy contains `Character`, `Warrior(Character)`, and `MagicWarrior(Warrior)`. Which structure is this?",
    );
    expect(parsed.hasCode).toBe(false);
    expect(parsed.hasInlineCode).toBe(true);
    expect(parsed.segments[0]).toMatchObject({ type: "text" });
  });

  it("extracts code from plain text with br line breaks", () => {
    const parsed = parseQuestion(
      "Trace the loop:<br>for i in range(3):<br>    print(i)",
    );
    expect(parsed.segments).toEqual([
      { type: "text", text: "Trace the loop:" },
      {
        type: "code",
        language: "python",
        code: "for i in range(3):\n    print(i)",
      },
    ]);
  });

  it("formats flattened prose code into a readable multiline code block", () => {
    const parsed = parseQuestion(
      "What is printed? numbers = [4, 7, 11] target = 10 for number in numbers: if number == target: print('Found') break else: print('Not found')",
    );
    expect(parsed.segments).toEqual([
      { type: "text", text: "What is printed?" },
      {
        type: "code",
        language: "python",
        code:
          "numbers = [4, 7, 11]\n" +
          "target = 10\n" +
          "for number in numbers:\n" +
          "    if number == target:\n" +
          "        print('Found')\n" +
          "        break\n" +
          "else:\n" +
          "    print('Not found')",
      },
    ]);
  });

  it("formats nested flattened functions and classes with indentation", () => {
    const nested = parseQuestion(
      "Which keyword is required inside inner() to reassign x from outer()? def outer(): x = 1 def inner(): x = 2",
    );
    expect(nested.segments[0]).toEqual({
      type: "text",
      text: "Which keyword is required inside inner() to reassign x from outer()?",
    });
    expect(nested.segments[1]).toEqual({
      type: "code",
      language: "python",
      code: "def outer():\n    x = 1\n    def inner():\n        x = 2",
    });

    const classes = parseQuestion(
      "What is the output of the following code? class Meta(type): pass class Course(metaclass=Meta): pass print(type(Course).__name__, type(Course()).__name__)",
    );
    expect(classes.segments).toEqual([
      { type: "text", text: "What is the output of the following code?" },
      {
        type: "code",
        language: "python",
        code:
          "class Meta(type):\n" +
          "    pass\n" +
          "class Course(metaclass=Meta):\n" +
          "    pass\n" +
          "print(type(Course).__name__, type(Course()).__name__)",
      },
    ]);
  });

  it("formats assignments, loops, lambdas, and decorators from flattened cards", () => {
    const parsed = parseQuestion(
      "What is the output, or which exception is raised? a = [10, 20, 30] b = a b[1] = 99 print(a)",
    );
    expect(parsed.segments[1]).toEqual({
      type: "code",
      language: "python",
      code: "a = [10, 20, 30]\nb = a\nb[1] = 99\nprint(a)",
    });

    const loop = parseQuestion(
      "What is printed? total = 0 for value in [2, 4, 6]: total += value print(total)",
    );
    expect(loop.segments[1]).toEqual({
      type: "code",
      language: "python",
      code: "total = 0\nfor value in [2, 4, 6]:\n    total += value\nprint(total)",
    });

    const decorator = parseQuestion(
      "What is printed? def deco(func): def wrapper(): print('Before') func() return wrapper @deco def greet(): print('Hello') greet()",
    );
    expect(decorator.segments[1]).toEqual({
      type: "code",
      language: "python",
      code:
        "def deco(func):\n" +
        "    def wrapper():\n" +
        "        print('Before')\n" +
        "        func()\n" +
        "    return wrapper\n" +
        "@deco\n" +
        "def greet():\n" +
        "    print('Hello')\n" +
        "greet()",
    });
  });

  it("extracts inline call and assignment expressions from prose", () => {
    const call = parseQuestion("What is min(['pear','fig'], key=len)?");
    expect(call.segments).toEqual([
      { type: "text", text: "What is the code below?" },
      { type: "code", code: "min(['pear','fig'], key=len)" },
    ]);

    const assignment = parseQuestion(
      "Which comprehension flattens matrix = [[1, 2], [3, 4]]?",
    );
    expect(assignment.segments).toEqual([
      { type: "text", text: "Which comprehension flattens the code below?" },
      { type: "code", code: "matrix = [[1, 2], [3, 4]]" },
    ]);
  });

  it("does not treat ordinary prose or equations as code", () => {
    const parsed = parseQuestion("If x = 5, what is x + 1?");
    expect(parsed.hasCode).toBe(false);
    expect(parsed.segments).toEqual([
      { type: "text", text: "If x = 5, what is x + 1?" },
    ]);
  });

  it("extracts pre blocks from flashcard HTML", () => {
    const split = splitHtmlCodeBlocks(
      '<p>What does this return?</p><pre><code class="language-python">def f():\n    return 1</code></pre>',
    );
    expect(split.html).toContain("What does this return?");
    expect(split.blocks).toEqual([
      { code: "def f():\n    return 1", language: "python" },
    ]);
  });

  it("normalizes whitespace without flattening code lines", () => {
    expect(
      normalizeQuestionText("first line  \r\n\r\n\r\n    indented  \r\n"),
    ).toBe("first line\n\n    indented");
  });
});
