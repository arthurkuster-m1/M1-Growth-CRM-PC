import { describe, expect, it } from "vitest";
import { Fragment, Schema } from "@tiptap/pm/model";
import { itensParaLista } from "./arrasto";

const esquema = new Schema({
  nodes: {
    doc: { content: "block+" },
    text: { group: "inline" },
    paragraph: { group: "block", content: "inline*", toDOM: () => ["p", 0] },
    heading: { group: "block", content: "inline*", toDOM: () => ["h2", 0] },
    bulletList: { group: "block", content: "listItem+", toDOM: () => ["ul", 0] },
    listItem: { content: "paragraph block*", toDOM: () => ["li", 0] },
    taskList: { group: "block", content: "taskItem+", toDOM: () => ["ul", 0] },
    taskItem: { content: "paragraph block*", attrs: { checked: { default: false } }, toDOM: () => ["li", 0] },
  },
});
const n = esquema.nodes;
const p = (t: string) => n.paragraph.create(null, esquema.text(t));
const marcadores = n.bulletList.create(null, [n.listItem.create(null, p("a"))]);
const tarefas = n.taskList.create(null, [n.taskItem.create(null, p("t"))]);

describe("soltar blocos dentro de uma lista", () => {
  it("um parágrafo vira item da lista", () => {
    const r = itensParaLista(Fragment.from(p("oi")), tarefas);
    expect(r.map((x) => x.type.name)).toEqual(["taskItem"]);
    expect(r[0].textContent).toBe("oi");
  });
  it("um título vira parágrafo dentro do item", () => {
    const r = itensParaLista(Fragment.from(n.heading.create(null, esquema.text("Tít"))), marcadores);
    expect(r[0].type.name).toBe("listItem");
    expect(r[0].firstChild!.type.name).toBe("paragraph");
    expect(r[0].textContent).toBe("Tít");
  });
  it("itens de outra lista são convertidos", () => {
    expect(itensParaLista(Fragment.from(tarefas), marcadores).map((x) => x.type.name)).toEqual(["listItem"]);
    expect(itensParaLista(Fragment.from(marcadores), tarefas).map((x) => x.type.name)).toEqual(["taskItem"]);
  });
  it("itens da mesma lista ficam como estão", () => {
    expect(itensParaLista(Fragment.from(tarefas), tarefas)[0]).toBe(tarefas.firstChild);
  });
});
