# Boas práticas e conceitos do projeto

Registro das decisões em que o projeto segue um caminho diferente do relatório do professor (com o motivo de cada uma) e dos conceitos estudados nas aulas.

---

## 1. Tratamento de erros centralizado (`errorHandler`)

### O que o relatório faz

Cada rota tem seu próprio `try/catch` para capturar o erro do Yup:

```ts
router.post("/", async (req, res) => {
    try {
        await schema.validate(req.body, { abortEarly: false });
        // ...
    } catch (error) {
        if (error instanceof yup.ValidationError) {
            return res.status(400).json({ message: error.errors });
        }
        return res.status(500).json({ message: "Erro interno" });
    }
});
```

### O que o projeto faz

A rota só valida. Se a validação falhar, o erro vai sozinho para um middleware único:

```ts
// src/controller/situationsController.ts
await schema.validate({ nameSituation }, { abortEarly: false });
```

```ts
// src/middlewares/errorHandler.ts
if (err instanceof yup.ValidationError) {
    return res.status(400).json({ message: err.errors });
}
```

O resultado no Postman é **idêntico** nas duas formas: mesmo status (400) e mesmo JSON.

### Onde está construído

| Arquivo | O que faz |
|---|---|
| `src/middlewares/errorHandler.ts` | Função com **4 parâmetros** (`err, req, res, next`). Com 4 parâmetros, o Express entende que ela é um middleware de erro. |
| `src/index.ts` (linha `app.use(errorHandler)`) | Registro **depois** de todas as rotas. O erro "desce" pela lista de `app.use` até chegar nele. |

### Erros que ele trata hoje

| Condição | Status | Origem |
|---|---|---|
| `err instanceof yup.ValidationError` | 400 | `schema.validate()` reprovou o body |
| `err.errno === 1452` | 400 | FK aponta para registro inexistente |
| `err.errno === 1451` | 400 | Tentou apagar um "pai" que tem "filhos" |
| `err.type === "entity.parse.failed"` | 400 | JSON mal escrito no body |
| qualquer outro | 500 | Falha inesperada (loga no console) |

### Como o erro chega até ele

```
rota async → throw (ex.: schema.validate falhou)
           → Express 5 captura sozinho
           → chama errorHandler(err, req, res, next)
           → o primeiro "if" que bater define a resposta
```

### Por que escolhemos esse caminho

1. **É o padrão recomendado pelo Express.** A documentação oficial do Express indica um middleware de erro registrado depois das rotas.
2. **O Express 5 dispensa o `try/catch`.** No Express 4, um erro em rota `async` não chegava ao middleware, e por isso o `try/catch` era necessário. O projeto usa Express 5 (`express@^5.2.1`), que encaminha esse erro sozinho.
3. **DRY (não repetir código).** São 6 tabelas, com 12 rotas de POST e PUT. A regra "erro de validação → 400" fica escrita uma vez, em vez de 12.
4. **Um lugar só para mudar.** Para alterar o formato da resposta de erro, basta editar um arquivo.
5. **Respostas padronizadas.** O mesmo tipo de erro devolve o mesmo status e o mesmo JSON em toda a API, o que facilita os testes no Postman e o front-end.
6. **Rede de segurança.** Um erro inesperado não derruba o servidor nem deixa a requisição sem resposta: ele vira 500, e o detalhe aparece só no terminal.
7. **Fácil de crescer.** Cada novo tipo de erro (ex.: token JWT inválido, nas aulas 17 e 18) entra como mais um `if` no mesmo arquivo.

### Contrapartida

- O fluxo do erro fica menos visível: lendo só a rota, não se vê para onde o erro vai. Por isso este documento existe.
- O código é diferente do mostrado em aula, embora o comportamento seja o mesmo.

### Como aplicar nas próximas tabelas

Em cada controller, basta:

1. Criar o `schema` do Yup com as regras dos campos.
2. Chamar `await schema.validate(dados, { abortEarly: false })` no POST e no PUT.

Não é preciso `try/catch` nem mexer no `errorHandler`.

---

## 2. `NOT NULL` repetido no `MODIFY COLUMN` (migrations de alteração)

### O que o relatório faz

```sql
ALTER TABLE `users` MODIFY COLUMN `password` VARCHAR(255) AFTER `email`
```

### O que o projeto faz

```sql
ALTER TABLE `users` MODIFY COLUMN `password` VARCHAR(255) NOT NULL AFTER `email`
ALTER TABLE `products` MODIFY COLUMN `slug` VARCHAR(255) NOT NULL AFTER `name`
```

Arquivos: `src/migration/1795879552524-AddPasswordToUsers.ts` e `src/migration/1795879552750-AddSlugToProducts.ts`.

### Por que

O `MODIFY` **redefine a coluna inteira**: o MySQL não aproveita os atributos antigos, só o que está escrito no comando. Sem o `NOT NULL`, a coluna passa a aceitar nulo, desfazendo o `isNullable: false` do `addColumn` sem aviso.

Os índices (`UNIQUE`, `PRIMARY KEY`) são uma exceção e continuam, porque não fazem parte da definição da coluna.

**Teste feito no MySQL 8.4 do projeto** (tabela temporária):

```sql
CREATE TABLE tmp (id INT, a VARCHAR(10) NOT NULL, b VARCHAR(10) NOT NULL UNIQUE);
ALTER TABLE tmp MODIFY COLUMN a VARCHAR(10) AFTER b;           -- sem NOT NULL
ALTER TABLE tmp MODIFY COLUMN b VARCHAR(10) NOT NULL AFTER id; -- com NOT NULL
```

Resultado: `a` virou `DEFAULT NULL` (passou a aceitar nulo). `b` continuou `NOT NULL` e manteve o `UNIQUE`.

**Conferido nas tabelas reais** (`information_schema.COLUMNS`):

| Tabela | Coluna | Posição | Aceita nulo | Índice |
|---|---|---|---|---|
| users | password | 4ª (depois de `email`) | NO | — |
| products | slug | 3ª (depois de `name`) | NO | UNI |

Referência: [MySQL 8.4 — ALTER TABLE, seção "Renaming, Redefining, and Reordering Columns"](https://dev.mysql.com/doc/refman/8.4/en/alter-table.html#alter-table-redefine-column).

---

## 3. Senha com bcrypt: Hash e Salt

Arquivos: `src/controller/usersController.ts` (POST e PATCH `/users/:id/password`) e `src/run-seeds.ts`.

```ts
import bcrypt from "bcryptjs";
const hash = await bcrypt.hash(password, 10); // 10 = custo (salt rounds)
```

### Hash

- É uma transformação de **mão única**: a partir da senha se gera o hash, mas a partir do hash não se volta à senha.
- O banco guarda **só o hash**. Se o banco vazar, as senhas originais não aparecem.
- Para conferir uma senha (o login, na aula 17), não se "descriptografa" o hash: o bcrypt calcula o hash da senha digitada e compara os dois, com `bcrypt.compare(senhaDigitada, hashDoBanco)`.
- O bcrypt é **lento de propósito**. Cada tentativa custa tempo, o que atrapalha quem tenta adivinhar senhas por força bruta.

### Salt

- É um valor **aleatório** que o bcrypt mistura à senha antes de gerar o hash.
- Por causa dele, **a mesma senha gera um hash diferente a cada vez**. Dois usuários com a senha `123456` ficam com hashes diferentes no banco.
- Isso impede o uso de **tabelas pré-calculadas** (rainbow tables), que são listas prontas de "senha → hash".
- O salt **não é segredo**: fica guardado dentro do próprio hash. É assim que o `bcrypt.compare` consegue refazer o cálculo.

### Custo (salt rounds = 10)

- O número passado em `bcrypt.hash(senha, 10)` é um **expoente**: o algoritmo repete o trabalho **2¹⁰ = 1024 vezes**.
- Cada +1 **dobra** o tempo. 10 é o padrão das bibliotecas para Node e o valor usado pelo professor. Para produção, muitos guias recomendam 12.

### Anatomia do hash gravado no banco

```
$2b$10$CCeLPOEv......................................
 │   │  └─ 22 caracteres de salt + 31 caracteres de hash
 │   └──── custo: 10 (2¹⁰ repetições)
 └──────── versão do algoritmo bcrypt (2b)
```

### Comprovado nos testes do projeto

- POST com a senha `123456` gravou `$2b$10$...` no banco, não o texto puro.
- O PUT de usuário não alterou o hash, porque o PUT não mexe na senha.
- Depois do PATCH com `novasenha`, `compare("novasenha", hash)` deu `true` e `compare("123456", hash)` deu `false`.

Referências: [Bcrypt — Wikipedia](https://en.wikipedia.org/wiki/Bcrypt) · [Passlib — formato do hash bcrypt](https://passlib.readthedocs.io/en/stable/lib/passlib.hash.bcrypt.html) · [Auth0 — Hashing in Action: Understanding bcrypt](https://auth0.com/blog/hashing-in-action-understanding-bcrypt/)

---

## 4. Senha escondida das respostas (`select: false`)

### O relatório

Não trata disso: os GETs e o POST de usuário devolviam o hash da senha.

### O projeto

```ts
// src/entities/User.ts
@Column({ type: "varchar", length: 255, select: false })
password!: string;
```

- `select: false` faz a coluna **não vir** nas consultas do TypeORM. Por isso ela não aparece em nenhuma resposta da API. O mesmo vale para `recoverPassword`.
- Quem precisa da senha pede explicitamente. Só o login faz isso:
  ```ts
  // src/services/AuthService.ts
  repo.findOne({ where: { email }, select: { id: true, name: true, email: true, password: true } });
  ```
- O POST de usuário busca o registro de novo depois de salvar (`findById`), para devolvê-lo sem a senha.

### Por que

1. **Segurança:** a API não deve expor nem o hash. Com o hash em mãos, alguém pode tentar adivinhar a senha offline, sem limite de tentativas.
2. **Evita o "hash duplo" do hook** (aviso do próprio relatório, aula 21): um usuário buscado no banco vem **sem** a senha. Assim, o `if (this.password)` do `@BeforeUpdate` é falso, e editar nome ou e-mail não gera o hash de novo em cima do hash.
   - **Testado:** criar → PUT do nome → login com a senha original continuou funcionando.

---

## 5. `verifyToken` aplicado no `app.use` (por grupo de rotas)

### O relatório

```ts
router.get("/users", verifyToken, async (req, res) => { ... });   // em cada rota
```

### O projeto

```ts
// src/index.ts
app.use('/users', verifyToken, users);   // vale para TODAS as rotas de /users
```

### Por que

- O efeito é o mesmo: o `verifyToken` roda antes do controller.
- **DRY:** são 5 grupos com 26 rotas no total. Com o middleware no `app.use`, ele é escrito uma vez por grupo, em vez de em cada rota.
- **Segurança:** uma rota nova dentro de um grupo restrito já nasce protegida, sem risco de alguém esquecer o `verifyToken` nela.
- As rotas abertas ficam explícitas no `index.ts`: `/login`, `/test-connection` e as de recuperação de senha.

---

## 6. `await sendMail` com `try/catch` (em vez de callback)

### O relatório

```ts
transporter.sendMail(message, (err) => { /* 400 ou 200 */ });
```

### O projeto

```ts
try {
    await transporter.sendMail(message);
} catch {
    return res.status(400).json({ message: `E-mail não enviado... ${process.env.EMAIL_ADM}` });
}
res.json({ message: "Enviado e-mail com instruções..." });
```

### Por que

- O resto da rota já é `async/await`. Sem o callback, o código segue de cima para baixo, sem uma função dentro da outra.
- Se você não passa o callback, o Nodemailer devolve uma Promise, então o `await` é o uso indicado pela própria biblioteca.
- O `try/catch` aqui é **local** de propósito: a falha de e-mail precisa de uma resposta específica (400 com o e-mail de contato), e não do 500 genérico do `errorHandler`.

---

## 7. Aula 19 reconstruída

O relatório não tinha a aula 19. A implementação segue o que as aulas 20 e 21 esperam:

| Item | Decisão |
|---|---|
| Migration | `AddRecoverPasswordToUsers`: coluna `recoverPassword` **nula** depois de `password` (aceita nulo → não precisou de `TRUNCATE`) |
| Rota | `POST /recover-password` recebe `email` e `urlRecoverPassword` (a página do front que vai abrir o link) |
| Chave | `crypto.randomBytes(32).toString("hex")`, ou seja, 64 caracteres aleatórios gerados pelo módulo `crypto`, que já vem no Node |
| Link enviado | `urlRecoverPassword?email=...&key=...` |

Se o professor tiver feito de outro jeito na aula 19 (outra forma de gerar a chave ou outro nome de rota), ajustamos.

---

## 8. Conceito: JWT (JSON Web Token)

Arquivos: `src/services/AuthService.ts` (gera) e `src/middlewares/AuthMiddleware.ts` (confere).

### O que é

É um "crachá" que a API entrega no login. O front envia esse crachá em toda requisição restrita, no cabeçalho `Authorization: Bearer <token>`. A API **não guarda sessão**: a prova de quem é o usuário está no próprio token.

### Estrutura: três partes separadas por ponto

```
eyJhbGciOiJIUzI1NiJ9 . eyJpZCI6MSwiZXhwIjoxNzk...} . SflKxwRJSMeKKF2QT4fwpM...
└─ header ──────────┘   └─ payload ──────────────┘   └─ assinatura ───────────┘
  algoritmo (HS256)      dados: { id, iat, exp }       HMAC(header+payload, JWT_SECRET)
```

- **Header e payload são só Base64**, não são criptografados: qualquer pessoa consegue ler. Por isso o token leva só o `id`, nunca a senha ou outros dados sensíveis.
- **A assinatura** é o que dá segurança. Ela é calculada com o `JWT_SECRET`, que só o servidor conhece. Se alguém alterar o payload (por exemplo, trocar o `id`), a assinatura deixa de bater.
- O `iat` registra quando o token foi emitido, e o `exp` diz quando ele expira. O `expiresIn: "7d"` define o `exp`.

### Gerar e conferir

```ts
jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "7d" });  // login
jwt.verify(token, process.env.JWT_SECRET);  // middleware: assinatura errada ou token expirado → lança erro → 401
```

### Por que a mesma mensagem para "e-mail não existe" e "senha errada"

Se as mensagens fossem diferentes, um atacante poderia testar e-mails e descobrir quais estão cadastrados. Com "Usuário ou senha inválidos" nos dois casos (401), ele não descobre.

### `JWT_SECRET`

- Fica só no `.env`, que não vai para o GitHub. O `.env.example` guarda só o nome da variável.
- Precisa ser longo e aleatório. O deste projeto foi gerado com `crypto.randomBytes(32)`.
- Quem descobre o secret consegue gerar tokens válidos para qualquer usuário.

---

## 9. `price` como `DECIMAL(10,2)` (o diagrama mostra `DECIMAL(2)`)

Arquivo: `src/migration/1795881407330-AddDescriptionAndPriceToProducts.ts`.

### Por que

No `DECIMAL(M,D)`, **M** é o total de dígitos e **D** é quantos ficam depois da vírgula.

| Definição | Equivale a | Maior valor | Serve para preço? |
|---|---|---|---|
| `DECIMAL(2)` (diagrama) | `DECIMAL(2,0)` | 99, sem centavos | Não |
| `DECIMAL(10,2)` (projeto) | 8 dígitos inteiros + 2 de centavos | 99.999.999,99 | Sim |

O próprio relatório aponta isso como "ponto para conferir com o professor".

### Por que `DECIMAL` e não `FLOAT`

O `FLOAT` guarda um valor **aproximado** (ex.: `0.1 + 0.2 = 0.30000000000000004`). Para dinheiro, o certo é o `DECIMAL`, que guarda o valor **exato**.

### Atenção nas respostas

O driver do MySQL devolve `DECIMAL` como **texto** (`"price": "30.00"`), para não perder precisão ao converter para número do JavaScript. No POST, a resposta mostra o valor como foi enviado (`25.5`). Nos GETs, ele vem do banco como `"25.50"`.
