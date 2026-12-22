import { instagram } from "./instagram";
import type { LeitorDaRede, RedeAutomatica } from "./tipos";
import { youtube } from "./youtube";

const LEITORES: Record<RedeAutomatica, LeitorDaRede> = { instagram, youtube };
export const leitorDa = (rede: RedeAutomatica): LeitorDaRede => LEITORES[rede];
