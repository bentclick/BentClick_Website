# LightCraft do BentClick

O editor da tela "Revelar no site" (`/dashboard/revelar/[photoId]`) é o [LightCraft](https://github.com/storytold/lightcraft) web, compilado aqui com correções nossas. Ele é servido em `public/lightcraft/<versão>`.

Assim não precisamos esperar uma versão oficial para corrigir um defeito.

## Versão atual: `0.20.0-bentclick.3`

Base: tag oficial `v0.20.0`. Patches em `patches/`, aplicados em ordem:

| Patch | O que faz | Enviado ao LightCraft |
|---|---|---|
| `0001` | Troca o relógio da remoção de hot pixels por `web_time`. Sem isso, o editor web trava ao revelar qualquer RAW ("time not implemented on this platform"). | storytold/lightcraft#4031 (issue #4017) |
| `0002` | Tira a marca ArtCraft: Discord e site no menu Ajuda, na barra superior, na janela Sobre e nas traduções. | Não: só vale para a nossa versão |
| `0003` | Dentro de uma página (`?host=parent`), a biblioteca começa vazia, sem as fotos de demonstração. Também esconde a tela de boas-vindas e os avisos de armazenamento do navegador. O editor mostra só a foto que o site abre. | Não, por enquanto |
| `0004` | Máscaras com IA calculadas no navegador (ver abaixo). A versão oficial só as tem no programa de computador, com o SAM 3 (3,4 GB). Também traduz "Mask 1" e "Tool Overlay". | Não: depende do nosso worker |

## Máscaras com IA

Objeto, Descrever, Assunto, Céu e Fundo usam dois modelos que rodam no computador de quem edita. A foto não sai dele.

| Modelo | Para quê | Tamanho |
|---|---|---|
| SAM 2.1 hiera small (Apache-2.0) | O contorno, a partir de um clique ou de uma caixa | 92 MB |
| Grounding DINO tiny (Apache-2.0) | Achar o que o texto descreve | 151 MB |

Como funciona:

1. O editor (patch `0004`, `apps/lightcraft-web/src/masks.rs`) gera a foto em 1008 px e manda para `mask-worker.js`.
2. O worker (`ai/src`, TypeScript) roda os modelos com ONNX Runtime Web e devolve a seleção. Com placa de vídeo (WebGPU) leva cerca de 1 s por máscara; sem ela, de 20 a 30 s.
3. Os modelos vêm de `POST /api/ai-models/<arquivo>`, que exige sessão no painel. No primeiro uso de todos, o site copia cada um do Hugging Face para o bucket privado. Depois disso só entrega um link curto.
4. Cada navegador baixa os modelos uma vez e os guarda.

`ai/models.json` é a lista única: endereço fixado num commit, tamanho e SHA-256. O site confere o arquivo ao guardar, e o worker confere de novo antes de usar. Para trocar um modelo, mude a entrada e recompile.

- **Assunto** são as pessoas principais. Sem pessoas, o que mais se destaca. **Fundo** é o assunto invertido.
- O detector só entende inglês. `ai/src/phrases.ts` traduz as palavras comuns de fotografia; palavra que falte ali entra no dicionário.

## Licença

- O código é MIT ou Apache-2.0. Distribuímos sob a MIT. Por isso `LICENSE-MIT`, `LICENSE-APACHE` e `NOTICE` vão junto dos arquivos publicados, além de `OFL-Inter.txt`, a licença da fonte embutida.
- As máscaras com IA usam ONNX Runtime Web (MIT), SAM 2.1 e Grounding DINO (Apache-2.0). Os créditos vão em `NOTICE-AI`.
- O nome e a logo ArtCraft são marca registrada e não entram na licença do código. Uma versão modificada precisa removê-los (`docs/brand/LICENSE-brand.txt` no repositório deles). O patch `0002` faz isso.
- Podemos dizer, em texto simples, que é baseado no LightCraft do time ArtCraft. A janela Sobre diz exatamente isso.

## Como compilar

```bash
vendor/lightcraft/build.sh /caminho/para/uma/pasta/vazia
```

O script clona a tag, aplica os patches, compila com `cargo xtask web`, empacota o worker das máscaras (`ai/build.mjs`) e copia o resultado para `public/lightcraft/<versão>`.

**Origem conferida.** O editor roda dentro do painel, com a sua sessão, e por isso pode chamar a API do site como você. Dois cuidados:

- O script confere que a tag ainda aponta para o commit auditado (`COMMIT`). Se alguém mover a tag, a compilação para.
- No fim, o script grava `SHA256SUMS.json` com o hash de cada arquivo gerado. O teste `src/lib/security/lightcraft-artifacts.test.ts` reprova se qualquer arquivo de `public/lightcraft` mudar sem passar pelo script.

## Ao atualizar

1. Ajuste `TAG`, `COMMIT` (o commit da tag nova, depois de revisar o que mudou) e `VERSION` em `build.sh`.
2. Ajuste `LIGHTCRAFT_VERSION` em `src/lib/security/csp.ts`. A pasta antiga sai de `public/lightcraft`.
3. Tire os patches que a versão oficial já incorporou.
4. Confira se o patch `0002` ainda cobre todas as telas: procure "ArtCraft" no código de `crates/ui-egui` e nas traduções.
5. Rode `npx vitest run src/lib/security`. Se o script embutido do `index.html` mudou, o teste mostra o hash novo de `LIGHTCRAFT_INLINE_SCRIPT_HASH`.
6. Teste no painel:
   - Abrir um RAW e esperar o selo "Prévia da câmera" sumir.
   - Mexer na exposição.
   - Criar as máscaras Assunto, Céu, Descrever e Objeto.
   - Clicar em "Aplicar à foto" e conferir a versão editada na coleção.
