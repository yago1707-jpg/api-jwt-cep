# API com login JWT, CORS e rota /cep protegida

## Autores

- Yago Barros
- Kelvin Antonio
- Flavio Kaua
- Gustavo Aragao

Exercício integrado das Aulas 14 e 15 (Express.js, ES Modules).

- **Login JWT** em `POST /login` (senhas com hash bcrypt)
- **Autorização por papéis** (`admin` / `user`) com o middleware `authorize`
- **CORS** com lista branca de origens para o front (`ALLOWED_ORIGINS`)
- **Helmet** para headers de segurança
- **`GET /cep/:cep`** dentro do **roteador protegido**, consultando o ViaCEP com **timeout** (`AbortController`) e **fallback** em cache

## Como rodar

```bash
npm install
cp .env.example .env     # no Windows (cmd): copy .env.example .env
npm start
```

Edite o `.env` e troque `JWT_SECRET` por um valor longo e aleatório. A API sobe em `http://localhost:3000`.

## Usuários de laboratório

| E-mail             | Senha          | Papel |
| ------------------ | -------------- | ----- |
| ana@exemplo.com    | `senha-do-lab` | admin |
| bruno@exemplo.com  | `senha-comum`  | user  |

## Rotas

| Método | Rota         | Proteção            | Respostas                             |
| ------ | ------------ | ------------------- | ------------------------------------- |
| GET    | `/health`    | pública             | 200                                   |
| POST   | `/login`     | pública             | 200 (token), 401                      |
| GET    | `/perfil`    | JWT                 | 200, 401                              |
| GET    | `/admin`     | JWT + papel `admin` | 200, 401, 403                         |
| GET    | `/cep/:cep`  | JWT                 | 200, 400, 401, 404, 502 (falha), 504 (timeout) |

## Testes automatizados

```bash
npm test
```

Cobrem os três cenários do exercício, sem depender da internet (o ViaCEP é simulado):

- **Acesso negado:** `/cep` sem token e com token inválido → 401; `/admin` com token comum → 403
- **Sucesso:** `/cep/01001000` com token → 200
- **Falha externa:** ViaCEP fora do ar → 502; ViaCEP lento (timeout) → 504; CEP já consultado volta do cache (fallback)
- Extras: CORS (origem permitida, bloqueada e preflight), login válido/inválido

## Testes manuais (curl)

```bash
# 1) Login e guardar o token
TOKEN=$(curl -s -X POST localhost:3000/login -H 'Content-Type: application/json' \
  -d '{"email":"bruno@exemplo.com","senha":"senha-comum"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')

# 2) Acesso negado -> 401
curl -i localhost:3000/cep/01001000

# 3) Sucesso -> 200
curl -i localhost:3000/cep/01001000 -H "Authorization: Bearer $TOKEN"

# 4) Falha externa -> 504: reinicie com timeout minúsculo e consulte um CEP ainda não consultado
CEP_TIMEOUT_MS=1 npm start
curl -i localhost:3000/cep/20040020 -H "Authorization: Bearer $TOKEN"
```

No Windows/Postman/Insomnia, use o arquivo `requests.http` (extensão REST Client do VS Code) ou configure *Bearer Auth* com o token.

## Estrutura

```
src/
  server.js                  # sobe o servidor
  app.js                     # helmet -> cors -> json -> rotas -> 404 -> erros
  config/auth.js             # segredo JWT (vem do .env)
  data/users.js              # usuários simulados (hash bcrypt)
  middlewares/
    ensureAuthenticated.js   # valida o JWT (401)
    authorize.js             # valida o papel (403)
  routes/
    public.routes.js         # /health, /login
    protected.routes.js      # /perfil, /admin, /cep/:cep
  services/cepService.js     # ViaCEP + timeout + cache/fallback
test/api.test.js
```
