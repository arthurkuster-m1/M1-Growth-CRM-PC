-- manifest: **Bucket dos arquivos das Anotações (0724).** `notas-arquivos` — privado, 25 MB, qualquer tipo (a rota de leitura só mostra imagem conhecida; o resto baixa), caminho `<empresa>/<uuid>-<nome>`, escrito e lido só pelo servidor (service role) depois dos gates de papel. Aditiva e idempotente.

-- ============================================================================
-- 0724 — ARQUIVOS DAS ANOTAÇÕES
--
-- As imagens e os documentos que se cola, arrasta ou envia para dentro de uma página de anotação.
-- Bucket PRIVADO e ZERO policy em `storage.objects`: ninguém alcança o arquivo direto. Quem lê é
-- `/api/v1/anotacoes/arquivos/<nome>` (membro da empresa, pela sessão) e quem escreve é a rota de
-- envio (manager+). A página guarda só o nome do arquivo.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('notas-arquivos', 'notas-arquivos', false, 26214400, null)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
