import { describe, expect, it } from "vitest";

import { montarFila, type PecaDaFila } from "./publicar";

const peca = (id: string, extra: Partial<PecaDaFila> = {}): PecaDaFila => ({
  id,
  numero: 1,
  titulo: id,
  status: "aprovado",
  formato: null,
  canais: ["instagram", "youtube"],
  data_prevista: "2026-12-22",
  hora: null,
  legenda: null,
  criativos: [],
  postadas: [],
  ...extra,
});
const ids = (l: PecaDaFila[]) => l.map((p) => p.id);

describe("fila do que falta postar", () => {
  it("separa atrasadas, hoje e próximos 7 dias, pela hora", () => {
    const fila = montarFila(
      [
        peca("sem-hora"),
        peca("tarde", { hora: "18:00" }),
        peca("cedo", { hora: "08:00" }),
        peca("ontem", { data_prevista: "2026-12-21" }),
        peca("semana", { data_prevista: "2026-12-29" }),
        peca("longe", { data_prevista: "2026-12-30" }),
      ],
      "2026-12-22",
    );
    expect(ids(fila.hoje)).toEqual(["cedo", "tarde", "sem-hora"]);
    expect(ids(fila.atrasadas)).toEqual(["ontem"]);
    expect(ids(fila.proximas)).toEqual(["semana"]);
  });

  it("no ar só fica enquanto falta o link de alguma rede", () => {
    const fila = montarFila(
      [
        peca("falta-uma", { status: "no_ar", postadas: ["instagram"] }),
        peca("completa", { status: "no_ar", postadas: ["instagram", "youtube"] }),
        peca("posta-a-mao", { status: "no_ar" }),
      ],
      "2026-12-22",
    );
    expect(ids(fila.hoje)).toEqual(["falta-uma"]);
  });
});
