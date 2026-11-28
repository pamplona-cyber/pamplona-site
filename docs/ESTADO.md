# ESTADO — pamplona.ia.br — 28/11/2026

## ✅ Feito
- Repositório `pamplona-cyber/pamplona-site` criado do zero, com design system comum (`public/assets/pamplona.css`), cabeçalho/rodapé e link "voltar para pamplona.ia.br".
- Central `/` (V1): cards de Ferramentas (Sorteador, Octógono 3D apontando para o GitHub Pages atual, Estúdio Sala 3D "em breve") e Projetos (Estúdio Sala, Cornerman Signature Seminar, Acesso MMA, Money Moicano MMA, tiagopamplona.com). Textos provisórios, a revisar.
- Sorteador `/sorteio/` V1:
  - Evento com nome, cor de destaque e logo.
  - Importa várias planilhas (Excel/CSV) ou nomes colados; detecta colunas extras e libera o filtro "Quem participa" (Todos, por tipo de ingresso, grupo do tipo, idade, cidade etc.).
  - Duplicatas: mesmo nº de ingresso já sai com um só; mesmo nome/e-mail/telefone aparece para decidir.
  - Lista congelada com impressão digital SHA-256; semente de 128 bits por sorteio; ordem por Fisher-Yates com SHA-256; ausente gera nova tentativa registrada.
  - 5 modelos: Octógono, Apagão, Plinko, Corrida de bolinhas, Roleta. Tempos: Rápido 10s, Médio 25s, Longo 40s, Longo com emoção 1min (com reviravoltas). Escolha inteligente de modelo e tempo.
  - Começa com todos os nomes e elimina até ficar legível nos primeiros ~5s.
  - Telão no mesmo computador (BroadcastChannel, funciona offline) e em outro aparelho (código de 6 letras, Worker + Durable Object).
  - Relatório imprimível, arquivo de auditoria (.json) e página `/sorteio/verificar`.
  - Offline depois da primeira visita (service worker).
- Testado no navegador (Playwright): fluxo completo, celular 375px sem rolagem lateral, verificação "Tudo confere".

## 🔗 Links publicados
- https://pamplona-site.tiagocpamplona.workers.dev (publicado pela Cloudflare a partir do GitHub; testado em 28/11: páginas, telão local e remoto, verificação).
- pamplona.ia.br: aguardando troca de nameservers no Registro.br.

## ⏭️ Próximos passos
1. Tiago adiciona pamplona.ia.br na Cloudflare, troca os nameservers no Registro.br e liga o Custom domain no Worker.
2. Ensaio com a planilha real do Sympla (Excel) e o telão do evento.
3. V2 do sorteador: som/vinheta, temas por evento, histórico de vários eventos, QR code para o telão.
4. Central: rodadas 2 a 5 da descoberta (conteúdo, visual, links reais dos projetos).
5. Migrar o Octógono 3D para `/octogono3d`.

## ⚠️ Pendências e decisões do Tiago
- Domínio: trocar os nameservers no Registro.br para os da Cloudflare (DNSSEC desligado antes).
- Textos e links dos cards da central (Acesso MMA, Money Moicano MMA sem link).
- Certificado A1 (.pfx) da Pamplona Filmes está no Google Drive: avaliar retirar ou restringir.

## 🖥️ Tarefas para o Executor local
- Antes do evento: abrir `pamplona.ia.br/sorteio/` uma vez com internet no notebook do telão (fica disponível offline).
- No evento: notebook no HDMI › "Abrir telão nesta máquina" › arrastar janela para o telão › Tela cheia.
