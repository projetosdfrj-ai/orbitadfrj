# Andamento: Órbita (TI)

Atualizado em 04/12/2026. Ponto de retomada da próxima sessão.

## Ambiente local

| O quê | Onde ou como |
|---|---|
| App | http://localhost:3000 (`npm start`, ou `node server/index.mjs`) |
| Supabase local | `D:\banco orbita\supabase-local`. Subir com `npx supabase start -x imgproxy,supavisor`. API na porta 57321, Studio na 57323 |
| Credenciais e chaves locais | `D:\banco orbita\CREDENCIAIS-TI.txt` |
| Login de TI | `ti@orbita.local`. É **admin** no banco local |
| Disco do Docker | `D:\banco orbita\docker` |
| Build e testes | `npm run build` e `npm test` (15 testes passando) |

## O que foi feito

### Layout e tema

- **Modo claro e escuro**: botão de sol/lua. A escolha fica salva no navegador.
- **Modo claro suave**: sem branco puro. Os tons ficam em `--l-bg`, `--l-surface` e `--l-input`, no fim de `src/theme.css`.
- **Animações** (GSAP + Lenis, em `src/motion.ts`):
  - tela de carregamento;
  - rolagem suave;
  - entradas animadas;
  - contadores animados nos números;
  - órbitas do hero.
- **Card de login**: monta e desfaz em pixels ao carregar, entrar e sair.
- **Modais internos**: montam e desfazem em pixels ao abrir e fechar, qualquer que seja a forma de fechar.
- **Hero**: o parallax e as interações com o mouse foram removidos. As luzes aleatórias do fundo continuam.
- **Cursor**: seta própria com o gradiente da marca, sem a haste. Há uma variante azul e verde para elementos clicáveis.
- **Login sem scroll**: o card cabe em telas baixas (resolução de referência: 1535×695).

As cores e os logos da marca não foram alterados.

### Painel de admin (novo)

- **Banco**:
  - `supabase/05-admin.sql` cria o papel de admin, os convites, a moderação, as métricas e as funções `orbita_admin_*`.
  - `supabase/06-promover-admin.sql` promove o primeiro admin.
  - Não usa chave secreta: cada função confere no banco se quem chama é admin ativo.
- **Tela**: `src/Admin.tsx` e `src/admin.css`. O botão **Admin** fica ao lado de "Trocar senha" e "Sair", e só aparece para admins.
- **Abas**:
  - **Visão geral**:
    - números: pessoas ativas, inativas, convites, contribuições, curtidas e avaliações;
    - gráficos: contribuições por mês, por tipo e por status;
    - quem mais contribui e os cards mais bem avaliados.
  - **Pessoas**:
    - convidar por e-mail, com opção de entrar como admin;
    - liberar, inativar (derruba a sessão da pessoa), reativar, tornar admin e remover admin;
    - busca e filtros.
  - **Conteúdo**: excluir qualquer card, com os comentários e a imagem.
  - **Comentários**: excluir qualquer comentário.
- **Proteções**: o admin não consegue inativar a si mesmo nem remover o próprio papel de admin.
- **Testado**:
  - **pela API**: quem não é admin recebe 403; o convite vira acesso liberado quando a conta é criada; inativar derruba a sessão.
  - **pela interface**: convidar, inativar, reativar, tornar admin, os dois temas e as quatro abas.
- **Convite**: o painel **não cria a conta de login**, porque isso exige a chave secreta, que não pode ir para o navegador. O TI cria a conta no Supabase (Studio, em Authentication → Users), e o acesso entra liberado sozinho se o e-mail tiver sido convidado.

## Pendências e próximos passos

- [ ] Aplicar `05-admin.sql` e `06-promover-admin.sql` no Supabase do **dono do projeto** (homologação primeiro). Só o banco local foi migrado.
- [ ] Atualizar o `LEIA-ME-TI.md` com os scripts 05 e 06 e com o fluxo de convite pelo painel.
- [ ] Adicionar testes automáticos (PGlite, em `tests/database.test.mjs`) para o `05-admin.sql`.
- [ ] O `SHA256SUMS.txt` está desatualizado desde o novo build. Regenerar antes de entregar o pacote.
- [ ] Decidir se a inclinação 3D e o brilho no hover dos cards e números continuam. Hoje continuam.
- [ ] Se for preciso criar contas pelo painel: a criação precisa ficar no servidor (rota no `server/index.mjs` com a chave secreta no `.env` do servidor) ou numa Edge Function. Decisão do usuário: por enquanto, sem criar contas.
- [ ] Pontos não testados em navegador real: Safari e Firefox, efeitos com mouse de verdade, e o cursor perto da borda da tela depois do recorte da imagem.
