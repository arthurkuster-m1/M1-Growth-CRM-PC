import { expect, it } from "vitest";

import { documentoDoMarkdown, pareceMarkdown } from "./blocos-simples";

it("markdown colado vira títulos, listas aninhadas, citação, divisor e código", () => {
  const d = documentoDoMarkdown(
    "# Plano\n\n- um\n  - dentro\n- dois\n\n1. primeiro\n- [x] feito\n> frase\n---\n```js\nconst a = 1;\n\n- b\n```\nfim **forte**",
  );
  expect(d.map((n) => n.type)).toEqual([
    "heading",
    "bulletList",
    "orderedList",
    "taskList",
    "blockquote",
    "horizontalRule",
    "codeBlock",
    "paragraph",
  ]);
  expect(d[1]!.content).toHaveLength(2);
  expect(d[1]!.content![0]!.content![1]!.type).toBe("bulletList");
  expect(d[3]!.content![0]!.attrs).toEqual({ checked: true });
  expect(d[6]).toEqual({
    type: "codeBlock",
    attrs: { language: "js" },
    content: [{ type: "text", text: "const a = 1;\n\n- b" }],
  });
  expect(d[7]!.content![1]).toEqual({ type: "text", text: "forte", marks: [{ type: "bold" }] });
});

it("só troca a colagem quando há mesmo markdown em várias linhas", () => {
  expect(pareceMarkdown("- um\n- dois")).toBe(true);
  expect(pareceMarkdown("uma linha\noutra linha")).toBe(false);
  expect(pareceMarkdown("1. só isto")).toBe(false);
});
