# Guia do Projeto — API Node.js + Express + TypeORM

> Matéria: Web 2 · Objetivo: replicar o diagrama `Diagrama do banco de dados.pdf`
> com **entities**, **migrations**, **seeds**, **services** (com paginação),
> **controllers** e **rotas CRUD**, usando **MySQL** como banco e testando a API
> no **Postman**.
>
> Documento escrito em 17/10/2026 com base nas documentações oficiais (links no
> final) e em testes feitos nas versões abaixo. Revisado em 18/10/2026: a
> avaliação é feita no **Postman** (não em PostgreSQL) → banco mantido em MySQL e
> adicionada a seção 9 (Testes no Postman). Revisado em 19/10/2026: projeto
> **alinhado ao do professor** (README, `tsconfig.json` e `.gitignore` da aula) →
> CommonJS, `src/data-source.ts`, `src/migration/`, `src/run-seeds.ts` e os
> mesmos comandos (`npm run start:watch`, `npx typeorm ... -d dist/data-source.js`,
> `node dist/run-seeds.js`).

---

## 0. Princípio do projeto: simples, para quem está aprendendo

Este projeto é para **aprender**. Toda implementação segue estas regras:

1. **Só o necessário.** Se uma opção já é o padrão do TypeORM/MySQL, ela **não**
   é escrita no código. Menos linhas = menos coisa para entender.
2. **Uma forma de fazer cada coisa.** Escolhemos o caminho documentado mais
   direto e usamos ele em todos os arquivos (todas as migrations seguem o mesmo
   molde, todos os services seguem o mesmo molde, etc.).
3. **Nada de "talvez um dia precise".** Recursos extras (nomes customizados,
   regras de cascata, abstrações, bibliotecas a mais) só entram quando o projeto
   realmente pedir.
4. **Comentário curto explicando o porquê**, não o óbvio.
5. **Todo passo é testável** (seção 8): só avança quando a verificação passa.
6. **Igual ao professor.** Estrutura de pastas, `tsconfig.json`, `.gitignore` e
   comandos seguem o material da aula. Só mudamos algo quando não funciona na
   nossa versão (ex.: TypeScript 7) — e anotamos o porquê.

---

## 1. Diagnóstico do projeto atual

### O que está correto ✅

| Item | Por quê |
|---|---|
| Express 5 com `express.Router()` em arquivo separado (`src/controller/login.ts`) | É o padrão da doc oficial: o Router é um "mini-app" montado com `app.use()` |
| TypeScript compilado com `tsc` para `dist/` e executado com `node` | É o fluxo do professor (README da aula) |
| Porta da API em **8080** | Sobe e responde: `GET http://localhost:8080/` → `200 OK` (testado) |
| Variáveis de ambiente com `dotenv` + `.env` no `.gitignore` + `.env.example` | Senha fora do Git e modelo para quem clonar |
| Pool `mysql2` com `DB_PORT=3306` | Configuração do pool está certa para MySQL |
| `npx tsc` compila sem erros | Testado |

### O que precisa ser corrigido ❌

| # | Problema | Evidência / consequência | Correção |
|---|---|---|---|
| 1 | **A conexão com o banco falha** | Ao subir: `Access denied for user 'root'@'localhost'` (`ER_ACCESS_DENIED_NO_PASSWORD_ERROR`, errno 1698). No Ubuntu o `root` do MySQL autentica via *socket*, não por senha vazia | Criar um usuário próprio do projeto com senha (seção 4) |
| 2 | **O projeto usa o pool `mysql2` direto, sem ORM** | Sem ORM não há entities, migrations nem a tabela `migrations` do diagrama | Usar TypeORM com MySQL (seção 3) — o `mysql2` continua sendo o driver por baixo |
| 3 | A API "sobe" mesmo com o banco fora | O `listen` roda antes e só loga o erro → API no ar sem banco | Conectar **primeiro** (`AppDataSource.initialize()`), depois `app.listen()`; se falhar, `process.exit(1)` |
| 4 | Porta 8080 fixa no código | Mudar a porta exige editar código | `PORT=8080` no `.env` |
| 5 | Script `start:watch` quebrado | `node --dist/index.js` não é uma flag válida | Refeito como no professor: `concurrently` rodando `tsc --watch` + `node --watch dist/index.js` (seção 7) |
| 6 | `dist/` está versionado no Git | Foi commitado antes do `.gitignore` | `git rm -r --cached dist` |
| 7 | Falta `app.use(express.json())` | Sem isso `req.body` fica `undefined` no POST/PUT | Adicionar antes das rotas |
| 8 | `typescript` não está no `package.json` | Vem "de carona" pelo `ts-node` | `npm i -D typescript` |
| 9 | `ts-node` **não funciona** com TypeScript 7 | Testado: `TypeError: Cannot read properties of undefined (reading 'fileExists')` | Não usamos: o fluxo do professor compila com `tsc` e roda o `dist/` com `node` |
| 10 | `tsconfig.json` sem suporte a decorators | O TypeORM exige `experimentalDecorators` e `emitDecoratorMetadata` | Usar o `tsconfig.json` do professor (seção 6) |

---

## 2. Stack escolhida (versões verificadas no npm em 17/10/2026)

| Pacote | Versão | Papel |
|---|---|---|
| Node.js | 22.23 (instalado) | Runtime. TypeORM 1.x exige `^20.19 \|\| ^22.13 \|\| >=24.11` ✅ |
| express | 5.x | Servidor HTTP / rotas |
| typeorm | 1.1.x | ORM: entities, migrations, repositories |
| reflect-metadata | 0.2.x | Obrigatório pelo TypeORM (decorators) |
| mysql2 | 3.x | Driver MySQL usado pelo TypeORM (já instalado) |
| dotenv | 18.x | Lê o `.env` (já instalado) |
| typescript | 7.x | Compilador (`tsc` → `dist/`) |
| concurrently | 10.x | Roda `tsc --watch` e `node --watch` juntos no `start:watch` |

Pacotes do README do professor que **não** instalamos:

| Pacote | Por quê |
|---|---|
| `ts-node` | não funciona com TypeScript 7 (testado) e os comandos da aula não usam |
| `@types/dotenv` | o `dotenv` atual já traz os próprios tipos; esse pacote é vazio/obsoleto |
| `yup`, `cors`, `slugify`, `bcryptjs`, `jsonwebtoken`, `nodemailer` | são de aulas futuras (slug, senha, login, e-mail) — não estão no diagrama |
| Postman | app desktop/web | Cliente HTTP onde a API é testada e avaliada (seção 9) |

**Por que TypeORM?** A tabela `migrations` do diagrama (`id`, `timestamp BIGINT`,
`name VARCHAR(255)`) é exatamente a tabela que o TypeORM cria sozinho para
controlar migrations. Ou seja: o diagrama foi gerado a partir de um projeto TypeORM.
**Não crie entity nem migration para `migrations`** — o TypeORM cuida dela.

---

## 3. Conceitos — o que é cada peça e como ela funciona

Fluxo de uma requisição:

```
Cliente (Postman)
   │  GET /users?page=2
   ▼
routes        → decide QUAL controller atende a URL
   ▼
controller    → lê req (params, query, body), chama o service, devolve res (status + JSON)
   ▼
service       → regra de negócio (validação, paginação, "existe?", etc.)
   ▼
repository    → (TypeORM) gera o SQL: find, save, remove...
   ▼
entity        → a classe que representa a tabela
   ▼
MySQL
```

### 3.1 Variáveis de ambiente (`.env`)

- **O que é:** configurações que mudam de máquina para máquina (porta, senha do banco).
  Ficam fora do código e fora do Git.
- **Como funciona:** o `dotenv` (ou o nativo `node --env-file=.env`) lê o arquivo e
  coloca tudo em `process.env`. **Todo valor chega como string** — por isso
  `Number(process.env.DB_PORT)`.
- **Regra:** `.env` no `.gitignore`; `.env.example` (sem senhas reais) no Git.

```env
# .env.example
PORT=8080

DB_HOST=localhost
DB_PORT=3306
DB_USER=projeto_p1
DB_PASSWORD=troque_esta_senha
DB_NAME=projeto_p1
```

### 3.2 Configuração da API (Express)

- `const app = express()` cria a aplicação.
- `app.use(express.json())` → transforma o corpo JSON em `req.body`.
- `app.use("/users", usersRouter)` → monta um Router num prefixo.
- **Express 5:** se um handler `async` lançar erro, o Express repassa sozinho para
  o middleware de erro (no Express 4 era preciso `try/catch` + `next(err)` em tudo).
- Middleware de erro tem **4 parâmetros** `(err, req, res, next)` e vai **depois**
  de todas as rotas.
- Express 5 mudou a sintaxe de rotas: curinga precisa de nome (`/*splat`),
  opcional usa chaves (`/order{/:id}`), não aceita regex na string (`:id(\d+)`).

### 3.3 DataSource (conexão via TypeORM)

Substitui o `mysql2.createPool`. Um único objeto com tudo sobre o banco:

```ts
// src/data-source.ts  (compilado em dist/data-source.js)
import "reflect-metadata";
import "dotenv/config";
import { DataSource } from "typeorm";
import { Situation } from "./entities/Situation";
// ...demais entities

const AppDataSource = new DataSource({
  type: "mysql",
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 3306),
  username: process.env.DB_USER ?? "",
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME ?? "",
  entities: [Situation, User, ProductCategory, ProductSituation, Product],
  migrations: [__dirname + "/migration/*.js"],  // __dirname = dist → dist/migration/*.js
  synchronize: false,   // NUNCA true quando usamos migrations
  logging: ["error"],
});

export default AppDataSource;
```

> **CommonJS não aceita `await` fora de função.** Por isso o `index.ts` usa
> `AppDataSource.initialize().then(...).catch(...)` e o seed fica dentro de
> `const runSeeds = async () => { ... }`.

Pontos da documentação oficial:
- `synchronize: true` recria o schema a cada start e **pode apagar dados**. A doc
  diz para desligar ao trabalhar com migrations.
- `initialize()` é chamado **uma vez** na inicialização da app.
- O CLI exige que o arquivo tenha **um único export** de DataSource (testado:
  `Given data source file must contain only one export of DataSource instance`).

### 3.4 Entities (os "models")

- **O que é:** uma classe TypeScript que representa uma tabela. Cada propriedade
  com `@Column` vira coluna.
- Decorators principais:
  - `@Entity("users")` → nome da tabela
  - `@PrimaryGeneratedColumn()` → `id INT` auto-incremento
  - `@Column({ type: "varchar", length: 255 })` → `VARCHAR(255)`
  - `@CreateDateColumn()` / `@UpdateDateColumn()` → `createdAt` / `updatedAt`
    preenchidos automaticamente
  - `@ManyToOne(() => Situation)` + `@JoinColumn({ name: "situationId" })` →
    chave estrangeira

> **Sempre informe o `type` da coluna** (`varchar`, `int`, `timestamp`): fica
> idêntico ao diagrama e não depende do TypeORM "adivinhar" o tipo.

> **Por que o `!` nas propriedades (`id!: number`)?** O `tsconfig` do professor
> tem `"strict": true`, que exige valor inicial em toda propriedade. Quem
> preenche as propriedades de uma entity é o TypeORM, então o `!` avisa o
> TypeScript: "pode confiar, esse valor vai existir".

**Relacionamentos (doc oficial):** `@ManyToOne` pode existir sozinho; `@OneToMany`
**não** existe sem o `@ManyToOne` do outro lado. Use o tipo `Relation<>` nas
propriedades de relação: `User` importa `Situation` e `Situation` importa `User`
(import circular), e o `Relation<>` evita problema com isso.

**Molde — lado "um" (pai, sem FK):**

```ts
@Entity("situations")
export class Situation {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 255 })
    nameSituation!: string;

    @CreateDateColumn({ type: "timestamp" })
    createdAt!: Date;

    @UpdateDateColumn({ type: "timestamp" })
    updatedAt!: Date;

    @OneToMany(() => User, (user) => user.situation)
    users!: Relation<User[]>;          // lista: 1 situação tem N users
}
```

**Molde — lado "muitos" (filho, com FK):**

```ts
@Entity("users")
export class User {
    // ...id, name, email, createdAt, updatedAt iguais ao molde acima

    @Column({ type: "int" })
    situationId!: number;              // a FK como número → POST com { "situationId": 1 }

    @ManyToOne(() => Situation, (situation) => situation.users)
    @JoinColumn({ name: "situationId" })
    situation!: Relation<Situation>;   // a mesma FK como objeto → relations: { situation: true }
}
```

As entities são registradas no `data-source.ts` **importando as classes**
(`entities: [Situation, User, ...]`).

**Conferir se entities e migrations estão iguais** (não cria arquivo nenhum;
rode `npx tsc` antes):

```bash
npx typeorm migration:generate src/migration/Check -d dist/data-source.js --dr
# esperado: "No changes in database schema were found"
```

### 3.5 Migrations

- **O que é:** arquivo versionado com o SQL que cria/altera tabelas. É o
  "histórico do banco", assim como o Git é o histórico do código.
- Cada migration tem `up()` (aplica) e `down()` (desfaz).
- Ficam em `src/migration/` (como no professor) e são compiladas para
  `dist/migration/`. O CLI roda a versão compilada: `-d dist/data-source.js`.
- Quando roda, o TypeORM grava uma linha na tabela `migrations` → não roda de novo.

Duas formas de criar:
1. **`migration:create`** → arquivo vazio, você escreve (`queryRunner.createTable(...)`).
   Melhor para **aprender**.
2. **`migration:generate`** → o TypeORM compara entities × banco e gera o SQL.

Neste projeto usamos a forma **1** (`migration:create` + `queryRunner.createTable`),
que é a "Migrations API" da documentação.

**Nome do arquivo × nome da classe:**

| | Exemplo | Número obrigatório? |
|---|---|---|
| Arquivo | `CreateSituationsTable.ts` | **Não** — tiramos para ficar mais limpo |
| Classe | `CreateSituationsTable1792361857447` | **Sim** — o TypeORM lê os **últimos 13 dígitos** do nome da classe; sem eles dá `migration name is wrong. Migration class name should have a JavaScript timestamp appended.` |

O número é um *timestamp Unix em milissegundos*: o momento em que o
`migration:create` foi rodado (1792361857447 = 18/10/2026 19:17:37). Ele serve para:
1. **Ordem** — o TypeORM roda do menor para o maior número **da classe** (a ordem
   alfabética dos arquivos não importa).
2. **Controle** — fica gravado na coluna `timestamp` da tabela `migrations`, para
   não rodar a mesma migration duas vezes.

Por isso **não mexa no número da classe**. Ao criar uma migration nova:
1. `npx typeorm migration:create src/migration/NomeDaMigration` (comando do professor)
2. o comando gera `1792...-NomeDaMigration.ts` → renomeie o **arquivo** para
   `NomeDaMigration.ts` (a classe dentro dele fica como está).

Ordem obrigatória (por causa das chaves estrangeiras): **primeiro as tabelas
"pai"**, depois as que apontam para elas.

| Ordem | Migration | Depende de |
|---|---|---|
| 1 | CreateSituationsTable | — |
| 2 | CreateUsersTable | situations |
| 3 | CreateProductCategoriesTable | — |
| 4 | CreateProductSituationsTable | — |
| 5 | CreateProductsTable | product_categories, product_situations |

**Relacionamentos — a FK fica sempre do lado "muitos":**

```
situations (1) ──────< (N) users                 users.situationId
product_categories (1) ──────< (N) products      products.productCategoryId
product_situations (1) ──────< (N) products      products.productSituationId
```

"Um para muitos" e "muitos para um" são o **mesmo relacionamento visto de cada
lado**. No banco ele é só a FK; nas entities vira `@OneToMany` (no pai) e
`@ManyToOne` (no filho). O diagrama não tem muitos-para-muitos nem um-para-um.

**Molde de uma migration** (todas seguem este formato):

```ts
import { MigrationInterface, QueryRunner, Table } from "typeorm";

export class CreateUsersTable1792361857766 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(new Table({
            name: "users",
            columns: [
                { name: "id", type: "int", isPrimary: true, isGenerated: true, generationStrategy: "increment" },
                { name: "name", type: "varchar", length: "255" },
                { name: "situationId", type: "int" },
                { name: "createdAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)" },
                { name: "updatedAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)", onUpdate: "CURRENT_TIMESTAMP(6)" },
            ],
            foreignKeys: [
                { columnNames: ["situationId"], referencedTableName: "situations", referencedColumnNames: ["id"] },
            ],
        }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable("users");
    }
}
```

| Opção | Por que está lá |
|---|---|
| `isPrimary` + `isGenerated` + `generationStrategy: "increment"` | gera `INT AUTO_INCREMENT PRIMARY KEY` (sem o `"increment"` o MySQL não cria o auto-incremento) |
| `default: "CURRENT_TIMESTAMP(6)"` | o banco preenche `createdAt`/`updatedAt` sozinho |
| `onUpdate: "CURRENT_TIMESTAMP(6)"` | o `updatedAt` se atualiza sozinho quando a linha muda |
| `precision: 6` / `(6)` | é o formato que o `@CreateDateColumn`/`@UpdateDateColumn` do TypeORM usa no MySQL (guarda microssegundos). Continua sendo `TIMESTAMP` como no diagrama; sem o `(6)` a migration e a entity ficariam diferentes |
| `foreignKeys` | cria a FK. Sem `onDelete`, o MySQL já **bloqueia** apagar um pai que ainda tem filhos — por isso não escrevemos |
| `dropTable` no `down()` | desfaz o `up()`; já remove as FKs da tabela junto |

### 3.6 Seeds

- **O que é:** script que insere dados iniciais (ex.: situações "Ativo", "Inativo").
- O TypeORM **não tem seed oficial**. Usamos o caminho mais simples, **sem
  biblioteca extra**: um script `src/run-seeds.ts` que faz
  `initialize()` → `repository.save()` → `destroy()`.
- Ordem igual à das migrations: situações/categorias **antes** de users/products
  (os filhos precisam do `id` dos pais — o script busca o pai pelo nome com
  `findOneByOrFail`).
- Seed deve ser **idempotente** (rodar 2× não duplica) — checar se já existe antes de inserir:

```ts
for (const nameSituation of ["Ativo", "Inativo", "Pendente"]) {
    if (!(await situationRepo.findOneBy({ nameSituation }))) {
        await situationRepo.save({ nameSituation });
    }
}
```

Dados inseridos: 3 situations, 3 product_categories, 2 product_situations,
3 users e 3 products. Rodar: `node dist/run-seeds.js` (depois do `migration:run`).

### 3.7 Paginação (PaginationService + interface)

- **O que é:** dividir uma lista grande em páginas e devolver uma por vez
  (`GET /users?page=2`). O banco lê e envia só 10 registros, não a tabela inteira.
- **No TypeORM (doc oficial):** `skip` = OFFSET (quantos pular), `take` = LIMIT
  (quantos trazer) — "devem ser usados juntos". Sempre com `order`, senão a
  ordem entre as páginas pode mudar.

**Por que um serviço só para a paginação?** Os passos são **iguais para todas as
tabelas**. Em vez de copiar 5 vezes (uma por controller), ficam **uma vez** em
`src/services/PaginationService.ts`, e os 5 services usam o mesmo `paginate()`.

**Por que existe um service por tabela?** Cada um cuida do banco de **uma**
tabela (tem o `repo` dela) e sabe o que é específico dela — ex.: `users` traz a
`situation` junto. O controller cuida só do HTTP (`req`/`res`).

```
usersController.ts → users.ts (service da tabela) → PaginationService.ts (passos da paginação)
```

**A interface** descreve o **formato** do que o `paginate()` devolve. Se alguém
usar um campo que não existe (ex.: `result.pages`), o TypeScript avisa na hora:

```ts
export interface PaginationResult<T> {
    status: number;     // 200, 400 ou 404
    error?: string;     // só quando deu errado
    data?: T[];         // só quando deu certo: os registros da página
    meta?: { page: number; limit: number; total: number; lastPage: number };
}
```

O `<T>` é um "tipo variável": vira `User` quando pagina users, `Product` quando
pagina products — por isso o mesmo serviço serve para qualquer tabela.

**PaginationService** (os passos da aula):

```ts
export async function paginate<T extends ObjectLiteral>(repo: Repository<T>, page: number, limit: number,
    options: FindManyOptions<T> = {}): Promise<PaginationResult<T>> {
    //contar o total de registros no banco de dados
    const total = await repo.count();
    //verificar se existem registros
    if (total === 0) return { status: 404, error: "Nenhum registro encontrado" };
    //calcular a última página
    const lastPage = Math.ceil(total / limit);
    //verificar se a página solicitada é válida
    if (!Number.isInteger(page) || page < 1 || page > lastPage) {
        return { status: 400, error: `Página inválida. Escolha uma página entre 1 e ${lastPage}` };
    }
    //calcular o offset (a partir de qual registro começar a busca)
    const offset = (page - 1) * limit;
    const data = await repo.find({ ...options, skip: offset, take: limit });
    return { status: 200, data, meta: { page, limit, total, lastPage } };
}
```

**Service da tabela** (só diz o que é específico dela):

```ts
export async function list(page: number, limit: number) {
    return paginate(repo, page, limit, { order: { id: "ASC" }, relations: { situation: true } });
}
```

**Controller** (só os passos de HTTP):

```ts
router.get("/", async (req: Request, res: Response) => {
    //receber o número da página; página 1 é o padrão
    const page = Number(req.query.page) || 1;
    //definir o limite de registros por página
    const limit = 10;
    const result = await service.list(page, limit);
    if (result.error) return res.status(result.status).json({ message: result.error });
    res.json({ data: result.data, meta: result.meta });
})
```

**Exemplo** com 25 registros (limite 10):

| Requisição | Resultado |
|---|---|
| `GET /situations` ou `?page=1` | 200 — ids 1 a 10, `meta: { page: 1, limit: 10, total: 25, lastPage: 3 }` |
| `?page=2` | 200 — ids 11 a 20 |
| `?page=3` | 200 — ids 21 a 25 |
| `?page=4`, `?page=-1`, `?page=1.5` | 400 — "Página inválida. Escolha uma página entre 1 e 3" |
| `?page=0` ou `?page=abc` | 200 — vira página 1 (o `\|\| 1` trata como "não informado") |
| tabela vazia | 404 — "Nenhum registro encontrado" |

### 3.8 Controllers

- Recebem `req`, chamam o service, respondem com o status HTTP correto.

| Ação | Método + rota | Status de sucesso |
|---|---|---|
| Listar (paginado) | `GET /users?page=1` | 200 (404 se vazia, 400 se página inválida) |
| Buscar um | `GET /users/:id` | 200 (ou 404) |
| Criar | `POST /users` | 201 |
| Atualizar | `PUT /users/:id` | 200 (ou 404) |
| Excluir | `DELETE /users/:id` | 204 (ou 404) |

Erros de entrada (campo faltando, FK inexistente) → **400**.

### 3.9 CRUD

**C**reate / **R**ead / **U**pdate / **D**elete. No TypeORM:
`repo.create()+repo.save()`, `repo.find()/findOneBy()`, `repo.merge()+repo.save()`,
`repo.delete()` ou `repo.remove()`.

---

## 4. Banco de dados — preparação

### MySQL local (3306, já instalado)

Corrige o erro de acesso do `root` criando um usuário próprio do projeto:

```bash
sudo mysql
```
```sql
-- charset igual ao do professor (aceita acentos e emojis)
CREATE DATABASE projeto_p1 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'projeto_p1'@'localhost' IDENTIFIED BY 'troque_esta_senha';
GRANT ALL PRIVILEGES ON projeto_p1.* TO 'projeto_p1'@'localhost';
FLUSH PRIVILEGES;
```

Conferir: `mysql -u projeto_p1 -p projeto_p1 -e 'SHOW TABLES;'`

---

## 5. Mapeamento do diagrama → entities

| Tabela | Colunas | Relacionamento |
|---|---|---|
| `situations` | id, nameSituation VARCHAR, createdAt, updatedAt | 1 situação → N users |
| `users` | id, name VARCHAR(255), email VARCHAR(255), situationId INT (FK), createdAt, updatedAt | N users → 1 situação |
| `product_categories` | id, name VARCHAR(255), createdAt, updatedAt | 1 categoria → N products |
| `product_situations` | id, name VARCHAR(255), createdAt, updatedAt | 1 situação → N products |
| `products` | id, name VARCHAR(255), productSituationId INT (FK), productCategoryId INT (FK), createdAt, updatedAt | N → 1 categoria; N → 1 situação |
| `migrations` | id, timestamp BIGINT, name | **criada pelo TypeORM** |

Pontos a confirmar com o professor:
- `nameSituation VARCHAR(25…` está cortado no PDF — provavelmente `VARCHAR(255)`.
- As seções "Indexes" estão recolhidas — não dá para ver se `email` é `UNIQUE`.

Nomes de colunas em camelCase (`situationId`, `createdAt`): o TypeORM cria as
colunas com o nome exato da propriedade, então o camelCase fica igual ao
diagrama. No MySQL dá para consultar direto: `SELECT situationId FROM users;`

---

## 6. `tsconfig.json`

É o `tsconfig.json` **do professor**, com uma única mudança:

| Opção do professor | O que fizemos | Por quê |
|---|---|---|
| `"moduleResolution": "node"` | **removida** | No TypeScript 7 essa opção não existe mais. Testado: `error TS5108: Option 'moduleResolution=node10' has been removed` |
| `"ignoreDeprecations": "6.0"` | **removida** | Só servia para silenciar o aviso acima no TypeScript 6; no 7 não resolve |
| todo o resto (`commonjs`, `es2016`, `strict`, decorators...) | igual | funciona no TypeScript 7 (testado) |

Pontos importantes:
- `"module": "commonjs"` → imports **sem** extensão (`from "./data-source"`) e
  **sem** `await` solto fora de função.
- `"experimentalDecorators"` + `"emitDecoratorMetadata"` → exigidos pelo TypeORM.
- `"strict": true` → por isso o `!` nas propriedades das entities (seção 3.4).

---

## 7. Estrutura de pastas e scripts

```
src/
├── index.ts                    # express(), json(), rotas, errorHandler, initialize() → listen()
├── data-source.ts              # conexão TypeORM → dist/data-source.js
├── run-seeds.ts                # seeds → node dist/run-seeds.js
├── migration/                  # CreateSituationsTable.ts, CreateUsersTable.ts...
├── entities/                   # Situation, User, ProductCategory, ProductSituation, Product
├── services/                   # um por tabela (list, findById, create, update, remove) + PaginationService.ts
├── controller/                 # um por tabela (situationsController.ts...): express.Router() com as 5 rotas + paginação
└── middlewares/                # errorHandler
```

> **Simplificação:** as rotas ficam no próprio controller (`express.Router()`),
> como no `login.ts` da aula — não existe pasta `routes/` separada.

**Rotas criadas** (todas com os mesmos 5 endpoints da seção 3.8):

| Prefixo | Campos obrigatórios no body (POST/PUT) |
|---|---|
| `/situations` | `nameSituation` |
| `/users` | `name`, `email`, `situationId` |
| `/product-categories` | `name` |
| `/product-situations` | `name` |
| `/products` | `name`, `productSituationId`, `productCategoryId` |

**Respostas de erro:**

| Situação | Status | Onde é tratado |
|---|---|---|
| campo obrigatório faltando | 400 | controller |
| `:id` não é número (`/users/abc`) | 400 | `router.param("id")` no controller |
| JSON mal escrito | 400 | errorHandler |
| FK aponta para registro que não existe (MySQL 1452) | 400 | errorHandler |
| apagar "pai" que ainda tem "filhos" (MySQL 1451) | 400 | errorHandler |
| id não existe | 404 | controller |
| qualquer outro erro | 500 | errorHandler |

`package.json` (scripts):

```jsonc
"scripts": {
  "build": "tsc",
  "start": "node dist/index.js",
  "start:watch": "tsc && concurrently \"tsc --watch\" \"node --watch dist/index.js\""
}
```

- `start:watch`: compila uma vez (`tsc`), depois roda **ao mesmo tempo**
  (`concurrently`) o `tsc --watch` (recompila quando você salva um `.ts`) e o
  `node --watch dist/index.js` (reinicia a API quando o `dist/` muda).
- O `tsc &&` na frente garante que o `dist/` existe antes do `node` tentar abrir.
- Migrations e seeds usam os comandos do README do professor direto
  (`npx typeorm ...` e `node dist/run-seeds.js`) — seção 10.

---

## 8. Roteiro por etapas

Cada etapa termina com uma verificação. Só avançamos quando ela passar.

| Etapa | O que fazer | Como verificar |
|---|---|---|
| **0. Correções base** | itens 3–8 da seção 1, `tsconfig` do professor, `.env` com `PORT` | `npm run start:watch` sobe na 8080 |
| **1. Banco + DataSource** | criar usuário MySQL (seção 4), instalar `typeorm reflect-metadata`, criar `src/data-source.ts`, `initialize()` antes do `listen()` | log "conectado" + `npx typeorm migration:show -d dist/data-source.js` sem erro |
| **2. Entities** | 5 entities com tipos explícitos e relações | `npx tsc` sem erro |
| **3. Migrations** | 5 migrations na ordem da seção 3.5 | `npx typeorm migration:run -d dist/data-source.js` → `SHOW TABLES;` mostra 6 tabelas (5 + `migrations`); `SHOW CREATE TABLE users;` mostra a FK |
| **4. Seeds** | situações, categorias, situações de produto, alguns users/products | `SELECT * FROM situations;` com dados; rodar 2× não duplica |
| **5. Services + paginação** | um service por recurso | no Postman, `GET {{baseUrl}}/users?page=1` retorna `data` + `meta` (`page`, `limit`, `total`, `lastPage`) |
| **6. Controllers + rotas CRUD** | 5 rotas por recurso | requests no Postman (seção 9): 200/201/204/400/404 |
| **7. Middleware de erro** | handler `(err, req, res, next)` | erro proposital → JSON 500, API não cai |
| **8. Validação final no Postman** | `migration:revert` até zerar → `migration:run` → `seed` → rodar a collection inteira no **Collection Runner** | todos os testes da collection passam; exportar a collection para `docs/postman/` |

---

## 9. Testes no Postman

A avaliação é feita chamando a API pelo Postman. Para isso:

**1. Environment** (canto superior direito → *Environments* → novo `projeto_p1`):

| Variável | Valor |
|---|---|
| `baseUrl` | `http://localhost:8080` |

Nas requests use `{{baseUrl}}/users` em vez de escrever a URL inteira.

**2. Collection** `Projeto P1` com uma pasta por recurso (`situations`, `users`,
`product-categories`, `product-situations`, `products`). Em cada pasta, as 5
requests da seção 3.8:

| Request | Método + URL | Body |
|---|---|---|
| Listar | `GET {{baseUrl}}/users?page=1` | — |
| Buscar | `GET {{baseUrl}}/users/{{userId}}` | — |
| Criar | `POST {{baseUrl}}/users` | *Body → raw → JSON* |
| Atualizar | `PUT {{baseUrl}}/users/{{userId}}` | *Body → raw → JSON* |
| Excluir | `DELETE {{baseUrl}}/users/{{userId}}` | — |

Exemplo de body do `POST /users`:

```json
{ "name": "Maria", "email": "maria@email.com", "situationId": 1 }
```

> Escolhendo *raw → JSON* o Postman envia o header `Content-Type: application/json`.
> Sem ele (ou sem `app.use(express.json())`) o `req.body` chega `undefined`.

**3. Testes automáticos** (aba *Scripts → Post-response* de cada request):

```js
// Criar → guarda o id para as próximas requests
pm.test("status 201", () => pm.response.to.have.status(201));
const body = pm.response.json();
pm.collectionVariables.set("userId", body.id);
```

```js
// Listar → confere o formato da paginação
pm.test("status 200", () => pm.response.to.have.status(200));
pm.test("tem data e meta", () => {
  const body = pm.response.json();
  pm.expect(body.data).to.be.an("array");
  pm.expect(body.meta).to.have.property("total");
});
```

Casos de erro que valem uma request cada: `POST` sem `name` → **400**;
`situationId` inexistente → **400**; `GET /users/999999` → **404**;
`DELETE` → **204** e, depois, `GET` do mesmo id → **404**.

**4. Rodar tudo:** na collection, *Run* (Collection Runner) executa as requests na
ordem — por isso deixe dentro de cada pasta: Criar → Listar → Buscar → Atualizar
→ Excluir. Ao final, *Export* da collection e do environment para
`docs/postman/` e commitar junto com o código.

---

## 10. Comandos do dia a dia

Iguais ao README do professor (o `dist/` precisa estar compilado — o
`start:watch` já faz isso):

```bash
npm install                                          # dependências
npm run start:watch                                  # compila e roda a API (recarrega sozinha)
npx typeorm migration:run -d dist/data-source.js     # aplica migrations pendentes
npx typeorm migration:revert -d dist/data-source.js  # desfaz a ÚLTIMA migration
npx typeorm migration:show -d dist/data-source.js    # lista migrations ([X] = já aplicada)
npx typeorm migration:create src/migration/Nome      # cria migration nova (renomeie o arquivo, seção 3.5)
node dist/run-seeds.js                               # insere dados iniciais
```

---

## 11. Fontes oficiais

(A página "Migrando para o Express 5" e as do MySQL/Postman ficam como referência
para consulta; as demais foram lidas para escrever este guia.)

- Express — Routing: https://expressjs.com/en/guide/routing.html
- Express — Error handling (Express 5 + async): https://expressjs.com/en/guide/error-handling.html
- Express — Migrando para o Express 5: https://expressjs.com/en/guide/migrating-5.html
- Node.js — Variáveis de ambiente / `.env` nativo: https://nodejs.org/api/environment_variables.html
- TypeORM — Getting started (instalação, `reflect-metadata`, decorators, ESM): https://typeorm.io/docs/getting-started/
- TypeORM — DataSource options: https://typeorm.io/docs/data-source/data-source-options/
- TypeORM — Migrations (por quê / setup / generate / executing): https://typeorm.io/docs/migrations/why/ · https://typeorm.io/docs/migrations/setup/ · https://typeorm.io/docs/migrations/generating/ · https://typeorm.io/docs/migrations/executing/
- TypeORM — Relações ManyToOne/OneToMany: https://typeorm.io/docs/relations/many-to-one-one-to-many-relations/
- TypeORM — Find options (`skip`/`take`/`order`/`relations`): https://typeorm.io/docs/working-with-entity-manager/find-options/
- MySQL — CREATE USER: https://dev.mysql.com/doc/refman/8.4/en/create-user.html
- Postman — Variáveis e environments: https://learning.postman.com/docs/sending-requests/variables/variables/
- Postman — Scripts de teste (`pm.test`, `pm.expect`): https://learning.postman.com/docs/tests-and-scripts/write-scripts/test-scripts/
- Postman — Collection Runner: https://learning.postman.com/docs/collections/running-collections/intro-to-collection-runs/
