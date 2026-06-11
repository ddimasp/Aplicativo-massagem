# Projeto Node.js – Busca de Mensagens

## Visão geral
Aplicação web simples em **Node.js** que serve páginas estáticas e oferece uma API para pesquisar mensagens armazenadas em um banco SQLite.  

- **server.js** – configuração do servidor Express, rotas e acesso ao SQLite. 
- **public/** – arquivos estáticos (HTML, CSS, JavaScript). 
- **database.sqlite** – banco de dados com a tabela `messages`. 
- **test.js** – testes básicos de integração. 

## Instalação

```bash
# Instala dependências
npm install
```

## Execução

```bash
# Inicia o servidor
node server.js
```

O servidor escuta na porta **3000** (ou na porta definida pela variável de ambiente `PORT`).  
Acesse `http://localhost:3000` no navegador.

## API

### GET `/search?q=texto`

#### Parâmetros
- `q` – texto a ser buscado nas mensagens (case‑insensitive, procura em `title` e `body`).

#### Resposta
```json
[
  {
    "id": 1,
    "title": "Exemplo",
    "body": "Mensagem de exemplo"
  },
  ...
]
```

#### Exemplo
```bash
curl "http://localhost:3000/search?q=exemplo"
```

## Estrutura de diretórios

```
projeto/
│
├─ public/                # arquivos estáticos
│   ├─ index.html         # página inicial
│   ├─ pesquisa.html      # página de busca
│   └─ js/
│       ├─ pesquisa.js    # lógica de busca cliente
│       └─ massagem.js    # script auxiliar
│
├─ server.js              # ponto de entrada do servidor
├─ database.sqlite        # banco SQLite
├─ test.js                # testes com supertest
├─ package.json
└─ README.md              # (este arquivo)
```

## Testes

```bash
npm test         # (script definido em package.json, se houver)
node test.js     # execução direta
```

## Dependências principais

- **express** – framework HTTP.
- **sqlite3** – driver SQLite.
- **supertest** – para testes de rotas.

## Contribuição

1. Fork o repositório.  
2. Crie uma branch para sua feature (`git checkout -b minha-feature`).  
3. Commit as mudanças com mensagens claras.  
4. Abra um Pull Request.

## Licença

Este projeto está licenciado sob a MIT License – veja o arquivo `LICENSE` (se adicionado) para detalhes.
# Aplicativo-massagem
