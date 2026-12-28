# M1 Growth CRM

CRM da M1: atendimento pelo WhatsApp, funil de vendas, agentes de IA, marketing, agenda, tarefas e finanças num só lugar. Várias empresas na mesma instalação, cada uma isolada das outras.

## Onde está cada coisa

| Documento | Para quê |
| --- | --- |
| [`CONTEXTO-M1.md`](CONTEXTO-M1.md) | Estado do projeto, servidor e próximos passos (leia primeiro) |
| [`CLAUDE.md`](CLAUDE.md) | Regras de desenvolvimento |
| [`docs/PLANO-M1.md`](docs/PLANO-M1.md) | Plano-mãe do produto |
| [`docs/HANDOFF-VPS-M1.md`](docs/HANDOFF-VPS-M1.md) | Servidor (VPS) |

## Tecnologia

Next.js 16, React 19, TypeScript, Tailwind 4, Supabase (Postgres com RLS, Auth, Realtime, Storage), Node 22 e pnpm.

## Desenvolvimento

```bash
pnpm install
```

```bash
pnpm dev
```

Antes de publicar: `pnpm typecheck`, `pnpm lint` e `pnpm test:unit`.

## Publicação

Cada envio para a `main` é construído pelo GitHub (`build-m1`) e a VPS atualiza sozinha.

## Licença

Ver [`LICENSE`](LICENSE).
