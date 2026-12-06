# talk

Uma rede social simples, no estilo dos microblogs da web 2.0: mensagens curtas de até **140 caracteres**, linha do tempo, seguidores e assuntos do momento.

Feita em HTML, CSS e JavaScript puro, sem dependências nem build. Os dados ficam no `localStorage` do navegador.

## Como usar

Abra o `index.html` no navegador, ou sirva a pasta:

```bash
python3 -m http.server 8000
```

Depois acesse <http://localhost:8000>. Entre com um dos perfis de exemplo ou crie sua conta.

## Funcionalidades

- **Talks** de até 140 caracteres, com contador regressivo (Ctrl/⌘ + Enter publica)
- **@menções**, **#hashtags** e URLs viram links automaticamente
- **Linha do tempo** com abas: Linha do tempo, @Menções, Retalks, Favoritos e Todos
- **Responder**, **Retalk** (repostar), **Favoritar** e **Apagar** os próprios talks
- **Seguir / deixar de seguir**, com sugestões em "Quem seguir" (prioriza seguidos em comum)
- **Perfil** com bio, local, contadores e listas de seguindo, seguidores e favoritos
- **Assuntos do momento**: as hashtags mais usadas nos últimos 7 dias
- **Busca** de pessoas e talks (comece com `#` para ir direto à hashtag)
- Barra **"N novos talks"**: os perfis de exemplo publicam sozinhos a cada ~25 s; os talks novos ficam pendentes até você clicar
- Sincronização entre abas do mesmo navegador e layout responsivo

Para voltar aos dados iniciais, use **Restaurar dados de exemplo** no rodapé.

## Estrutura

| Arquivo      | Conteúdo                                          |
|--------------|---------------------------------------------------|
| `index.html` | Marcação: barra superior, login/cadastro e layout |
| `style.css`  | Visual: barra escura, céu com nuvens, painéis     |
| `app.js`     | Estado, roteamento por hash, views e ações        |

## Limitações

Não há servidor: cada navegador tem a própria base e qualquer pessoa pode entrar com qualquer perfil, sem senha. Para uso real com vários usuários seria preciso um backend com autenticação e banco de dados.
