# ESTADO — pamplona.ia.br — 22/12/2026

## ✅ Feito
- Central `/` (V1) e Sorteador `/sorteio/` publicados em https://pamplona-site.tiagocpamplona.workers.dev (Cloudflare Worker, deploy automático a cada push na branch `claude/pamplona-filmes-architecture-7k0mg6`).
- **Sorteador usado no Seminário João Miyao (29/11)**: 3 sorteios, 1 ausente com novo sorteio. Arquivo de auditoria conferido: tudo confere. Problema visto: lista colada do PDF com numeração ("34. Yumi") → corrigido na V2.
- **Sorteador V2** (29/11):
  - Importa Excel, CSV, **PDF** (pdf.js, local) e **foto/print** (OCR Tesseract.js, baixado do jsDelivr na hora); nomes colados aceitam "Nome; Categoria".
  - Tira numeração do começo ("1.", "2)", "3 -"), marca nomes cortados ("..."), **tela de revisão** editável (nome, categoria, tirar/adicionar pessoa).
  - Nome no telão **"T. Pamplona"**; se repetir no mesmo sorteio, usa o primeiro nome inteiro.
  - Telão: **abertura de 3s** com todos os nomes indo para as bolas/fatias; listas **Participando** (branco, esquerda) e **Eliminados** (vermelho, direita); tudo maior.
  - **Vários vencedores**: "Juntos, num pódio" ou "Um por vez"; ausente → substituto.
  - **Pesos por categoria** (1x a 10x) com a chance de cada pessoa na tela.
  - **Botão Testar** (selo TESTE no telão, não entra no relatório).
  - **Som** gerado no navegador (tic, batidas, saída, quase, rufar, fanfarra, aplausos) com "Ativar som" e volume no telão.
  - Auditoria v2 (algoritmo ponderado) e verificador que aceita v1 e v2.
- Testes (Playwright, local): fluxo completo V2, PDF real do Sympla (39 pessoas, 3 nomes cortados detectados), verificação v2 e do arquivo real de 29/11 "Tudo confere", celular 375px sem rolagem lateral, som sem erros nos 5 modelos.

- **PAMPLONACUT em `/pamplonacut/`** (22/12): cópia do artefato do Claude (467836b4…, versão 1797378189-85ab) com o **modo novo projeto**:
  - Tela Projetos: abrir pasta de vídeos, escolher vídeos ou abrir um `.json`. Cada vídeo vira uma take; miniaturas geradas no navegador; vídeo horizontal abre em 16:9 (YOUTUBE).
  - Os vídeos nunca sobem: o projeto e as edições ficam no localStorage (`pcutP:<id>`, `pcut2:<id>`); **Exportar** baixa `<nome>.pamplonacut.json`. Ao recarregar, o app pede a pasta de novo e liga os arquivos pelo nome.
  - Sem stems (voz/reverb/ambiência) nem recorte da pessoa: o áudio vem do próprio vídeo (até 600 MB por arquivo).
  - A Golbox não foi publicada (material do cliente). Se `projetos/golbox/` existir ao lado do index.html (como no artefato), ela abre como antes, e só ela usa o banco do claude.ai.

## 🔗 Links publicados
- https://pamplona-site.tiagocpamplona.workers.dev (central)
- https://pamplona-site.tiagocpamplona.workers.dev/sorteio/ (sorteador)
- pamplona.ia.br: aguardando Add a domain na Cloudflare + troca de nameservers no Registro.br.

## ⏭️ Próximos passos
1. Ensaio do Tiago com a V2 (som no telão real, pesos, pódio).
2. Domínio pamplona.ia.br (painel de publicação, passos 7 a 11).
3. V3 do sorteador: QR code para conectar o telão, temas por evento, histórico de eventos. (Sem vinheta da Pamplona.)
4. Central: rodadas 2 a 5 da descoberta (conteúdo, visual, links reais).
5. Migrar o Octógono 3D para `/octogono3d`.
6. PAMPLONACUT: cortar uma take em duas (hoje é uma take por arquivo), importar trilha/SFX, levar o modo novo projeto de volta ao artefato.
7. Narração (artefato Crew Fight Narração) em `/narracao`.

## ⚠️ Pendências e decisões do Tiago
- Nameservers no Registro.br.
- Textos e links dos cards da central (Acesso MMA, Money Moicano MMA sem link).
- Certificado A1 (.pfx) no Google Drive: avaliar retirar ou restringir.

## 🖥️ Tarefas para o Executor local
- Antes de cada evento: abrir /sorteio/ uma vez com internet no notebook do telão; exportar a lista do Sympla em Excel (com tipo de ingresso).
