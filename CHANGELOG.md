# Changelog

Formato de [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e versões em
[SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Alterado

- `SAL_DO_IP` e `CHAVE_CIFRA_MENSAGENS` ficaram opcionais: sem elas, o app deriva as duas da
  `SUPABASE_SECRET_KEY` com HKDF-SHA256 (ADR 0005). `CRON_SECRET` ficou opcional: sem ela, a
  tarefa diária fica desligada e a rota responde 503.

## [0.1.0] - 2026-12-16

Primeira versão. Tudo grátis, para todos.

### Adicionado

- Login com Google, Facebook e Microsoft, cadastro com nome completo e apelido, e entrada
  automática no grupo de quem chegou por um convite.
- Grupos de 3 a 200 pessoas com capa de arte ou foto, descrição, data, valor e local.
- Convite por código de 8 caracteres, com página pública que mostra só nome, capa,
  descrição e número de participantes, e código novo quando a organizadora quiser.
- Lista de desejos, mural, casais que não se tiram e regra de não repetir o par do ano
  anterior em grupos copiados.
- Sorteio pela organizadora, com refazer e desfazer; porta que revela só o nome tirado.
- Mensagens anônimas nos dois sentidos, com silenciar e denunciar.
- Avisos no site, lembretes automáticos pela tarefa diária e texto pronto para o WhatsApp.
- Sair, remover, bloquear, transferir a organização, encerrar, excluir e copiar o grupo.
- Minha conta: editar dados, baixar os dados em JSON e excluir a conta.
- Administração das denúncias, sem acesso a participantes, pares ou conversas.
- Páginas Como funciona, Ajuda, Amigo oculto, Termos de uso e Política de privacidade.

### Segurança

- RLS em todas as tabelas, Storage privado e conferência de permissão no servidor.
- Mensagens anônimas guardadas cifradas e sem autor.
- Limites de taxa por pessoa e por IP (o IP só entra como hash com sal).
- A conexão ao banco descarta os parâmetros extras que a integração Vercel e Supabase põe
  na `POSTGRES_URL` e mantém só o `sslmode`.
