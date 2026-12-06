# Teste de aceite no projeto Supabase do TI

1. Confirmar que todas as tabelas orbita_* têm RLS e que orbita-images é privado.
2. Criar/convidar duas contas A e B, liberar membership para ambas e testar convite, definição de senha, login, logout e recuperação por e-mail.
3. Criar conta C sem membership; confirmar que não acessa acervo nem Storage, inclusive via API direta.
4. A publica um card com imagem, tags/projeto e status. Fechar navegador e abrir novamente: dados persistem.
5. B comenta, avalia de 0 a 5, curte, salva e sinaliza colaboração. A vê os contadores e a colaboração, sem a lista de pessoas que salvaram.
6. B não vê Editar/Excluir no card de A. Uma tentativa direta de update/delete como B não altera o card.
7. A edita texto, imagem e tags; comentários e avaliações continuam presentes.
8. A exclui após confirmar; o card e as interações associadas são removidos.
9. Uma imagem maior que 8 MiB e um formato não aceito são rejeitados.
10. O destaque corresponde à fórmula e muda após interações e recarregamento. Qualquer tipo de contribuição pode aparecer.
11. Desativar B; confirmar o bloqueio de novas consultas/assinaturas de imagem. Links já assinados só expiram após o prazo de até 1h.
12. Verificar computador/celular e carregamento das fontes, logo e imagem. Recarregar após expiração de links assinados.
13. Testar backup e restauração do banco E dos arquivos. Conferir logs sem tokens ou credenciais.

A implementação foi compilada e testada localmente, sem usar o projeto real da empresa. Os testes automáticos exercitam PostgreSQL e RLS em PGlite, com schemas auxiliares de Auth/Storage para representar o ambiente. Eles não substituem os testes de integração do Supabase Auth, SMTP, Storage HTTP, domínio ou contêiner real.
