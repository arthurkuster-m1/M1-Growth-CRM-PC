import { describe, expect, it } from "vitest";
import { Fragment, Schema } from "@tiptap/pm/model";
import { anotarRecortadas, esquecerRecortada, foiRecortada, limparRecortadas } from "./recortadas";

const esquema = new Schema({ nodes: { doc: { content: "block+" }, text: { group: "inline" }, subpagina: { group: "block", atom: true, attrs: { pageId: { default: "" } } }, paragraph: { group: "block", content: "inline*" } } });

describe("subpáginas recortadas", () => {
  it("guarda o cartão recortado por uma hora e esquece quando colado", () => {
    limparRecortadas();
    anotarRecortadas(Fragment.from([esquema.nodes.subpagina!.create({ pageId: "p1" }), esquema.nodes.paragraph!.create()]), 1000);
    expect(foiRecortada("p1", 2000)).toBe(true);
    expect(foiRecortada("p2", 2000)).toBe(false);
    expect(foiRecortada("p1", 1000 + 61 * 60 * 1000)).toBe(false);
    esquecerRecortada("p1");
    expect(foiRecortada("p1", 2000)).toBe(false);
  });
});
