# pamplona.ia.br

Site da Pamplona Filmes e os webapps publicados em `pamplona.ia.br/<app>`.

| Caminho | O que é |
|---|---|
| `/` | Central de projetos e ferramentas |
| `/queima-de-arquivos/` | Página e demonstração do app para Mac. Ao atualizar o ZIP, sincronize nome, versão do termo e SHA-256 no site.js, index.html, Worker e wrangler.jsonc. |
| `/pamplonacut/` | Editor de linha do tempo (NLE) que abre uma pasta de vídeos do computador |
| `/tablekids/` | Apresentação do Tablekids (fonte em `site/` do repositório privado `tablekids-controller`; não editar aqui) |
| `/tabletkid-controller/` | Tablekids Controller: painel da família, com entrada por código (servidor em `src/ponte.js`); demonstração em `demo/` (gerado por `publicar-web.sh` do repositório privado `tablekids-controller`; não editar aqui) |
| `/sorteio/` | Sorteador auditável com telão (controle) |
| `/sorteio/telao` | Tela limpa para o telão (abre por HDMI ou por código) |
| `/sorteio/verificar` | Refaz um sorteio a partir do arquivo de auditoria |
| `/api/sala/<código>` | Canal em tempo real entre o controle e os telões |

## Estrutura

```
public/            arquivos estáticos (o que vai para o ar)
  assets/          design system comum (cores, fontes, cabeçalho, rodapé)
  pamplonacut/     editor de vídeo (um index.html; os vídeos nunca sobem, ficam no computador)
  sorteio/         sorteador
    js/core.js     sorteio auditável (SHA-256, semente, Fisher-Yates, filtros)
    js/importar.js leitura de planilhas (CSV, Excel) e detecção de duplicatas
    js/palco.js    as 5 animações (Octógono, Apagão, Plinko, Corrida, Roleta)
    js/controle.js painel de controle
    js/telao.js    tela do telão
    vendor/        SheetJS 0.18.5 (Apache-2.0), carregado só ao abrir um Excel
src/worker.js      Worker da Cloudflare: serve /public e o Durable Object "Sala"
wrangler.jsonc     configuração da Cloudflare
docs/ESTADO.md     memória do projeto entre conversas
```

## Rodar localmente

```bash
npm install
npx wrangler dev
```

Abra http://127.0.0.1:8787/sorteio/. Para ver um modelo com nomes fictícios: `/sorteio/telao?demo=octogono&n=40&tempo=medio` (modelos: `octogono`, `apagao`, `plinko`, `corrida`, `roleta`; tempos: `rapido`, `medio`, `longo`, `emocao`).

## Nova ferramenta

Cada ferramenta é uma pasta em `public/<nome>/` com o seu `index.html`, mais um card em `public/index.html`. Um artefato do Claude vira ferramenta copiando o `index.html` dele para essa pasta; se usar `window.claude` (banco, comentários), precisa de alternativa fora do claude.ai (localStorage, arquivo .json ou o Worker).

## Publicação

Cloudflare › Workers & Pages › Create › Import a repository › `pamplona-site`. Cada push na branch de produção publica sozinho. Domínio: Settings › Domains & Routes › Custom domain `pamplona.ia.br`.

## Privacidade

As planilhas de participantes são lidas só no navegador de quem controla o sorteio e nunca entram neste repositório (`.gitignore` bloqueia `.csv`, `.xlsx` e `.xls`). Só os nomes de exibição (primeiro e último nome) passam pelo servidor quando se usa o telão em outro aparelho, e a sala se apaga em 24 horas.
