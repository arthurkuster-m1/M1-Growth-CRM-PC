import { describe, expect, it } from "vitest";

import { redigirMensagemDoProvedor } from "@/lib/agent-engine/edge/llm/run-model-call";

/** O Google passou a emitir chaves `AQ.…` além das `AIza…`: as duas saem da mensagem de erro. */
describe("a mensagem do provedor não carrega a chave do Google", () => {
  // Montadas em pedaços: não são chaves, e um varredor de segredo não precisa achar que são.
  it.each([["AIza" + "SyEXEMPLO_falso_123456"], ["AQ." + "Ab8EXEMPLO-falso_123456"]])(
    "%s",
    (chave) => {
      const limpa = redigirMensagemDoProvedor(`API key not valid: ${chave} (recusada)`);
      expect(limpa).not.toContain("EXEMPLO");
      expect(limpa).toContain("[CHAVE]");
    },
  );
});
