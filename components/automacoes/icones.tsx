import {
  ArrowBendUpLeft,
  ArrowsClockwise,
  Brain,
  Cake,
  CalendarBlank,
  CalendarCheck,
  CalendarDots,
  CalendarPlus,
  CalendarX,
  ChatCircle,
  ChatsCircle,
  CheckCircle,
  ClipboardText,
  Clock,
  ClockCountdown,
  FacebookLogo,
  Flag,
  FlowArrow,
  Funnel,
  GitBranch,
  Handshake,
  Hourglass,
  Kanban,
  Lightning,
  ListChecks,
  PaperPlaneTilt,
  Play,
  Robot,
  Sparkle,
  Tag,
  UserCircle,
  UserPlus,
  Warning,
  WarningCircle,
  WebhooksLogo,
  WhatsappLogo,
  XCircle,
} from "@/lib/ui/icons";
import type { CategoriaDeGatilho } from "@/lib/automation/catalogo-de-gatilhos";
import type { GrupoDePasso } from "@/lib/automation/catalogo-de-passos";
import { cn } from "@/lib/utils";

const ICONES = {
  ArrowBendUpLeft,
  ArrowsClockwise,
  Brain,
  Cake,
  CalendarBlank,
  CalendarCheck,
  CalendarDots,
  CalendarPlus,
  CalendarX,
  ChatCircle,
  ChatsCircle,
  CheckCircle,
  ClipboardText,
  Clock,
  ClockCountdown,
  FacebookLogo,
  Flag,
  FlowArrow,
  Funnel,
  GitBranch,
  Handshake,
  Hourglass,
  Kanban,
  Lightning,
  ListChecks,
  PaperPlaneTilt,
  Play,
  Robot,
  Sparkle,
  Tag,
  UserCircle,
  UserPlus,
  Warning,
  WarningCircle,
  WebhooksLogo,
  WhatsappLogo,
  XCircle,
};

/** O ícone de um gatilho ou passo, pelo nome que o catálogo guarda. */
export function Icone({
  nome,
  size = 20,
  className,
}: {
  nome: string;
  size?: number;
  className?: string;
}) {
  const C = ICONES[nome as keyof typeof ICONES] ?? Lightning;
  return <C size={size} className={className} aria-hidden />;
}

/** Uma cor por família: a pessoa reconhece o tipo do passo antes de ler. */
export const COR: Record<CategoriaDeGatilho | GrupoDePasso, string> = {
  crm: "bg-info-bg text-info-fg",
  clientes: "bg-info-bg text-info-fg",
  tags: "bg-accent-soft text-primary",
  conversa: "bg-success-bg text-success-fg",
  agenda: "bg-warning-bg text-warning-fg",
  datas: "bg-warning-bg text-warning-fg",
  ia: "bg-accent-soft text-primary",
  outras: "bg-secondary text-foreground",
  mensagens: "bg-success-bg text-success-fg",
  logica: "bg-warning-bg text-warning-fg",
  equipe: "bg-accent-soft text-primary",
  integracoes: "bg-secondary text-foreground",
};

export function Selo({
  icone,
  cor,
  size = 36,
  className,
}: {
  icone: string;
  cor: keyof typeof COR;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-xl", COR[cor], className)}
      style={{ width: size, height: size }}
    >
      <Icone nome={icone} size={Math.round(size * 0.55)} />
    </span>
  );
}
