// porta definida no .env (PORT), padrão 8080

//imports

import "dotenv/config";
import express from "express";
import cors from "cors";

//criar aplicação

const app = express()

//transforma o corpo JSON da requisição em req.body
app.use(express.json())

//CORS: libera requisições de outras origens (ex.: front React em outra porta)
app.use(cors())

//controller
import login from "./controller/login";
import testConnection from "./controller/testConnectionController";
import situations from "./controller/situationsController";
import users from "./controller/usersController";
import productCategories from "./controller/productCategoriesController";
import productSituations from "./controller/productSituationsController";
import products from "./controller/productsController";
import recoverPassword from "./controller/recoverPasswordController";

//middleware de erro
import { errorHandler } from "./middlewares/errorHandler";

//middleware de autenticação (JWT)
import { verifyToken } from "./middlewares/AuthMiddleware";

//conexão com o banco (TypeORM)
import AppDataSource from "./data-source";

//rotas abertas (sem token): login, teste de conexão e recuperação de senha
app.use('/', login)
app.use('/test-connection', testConnection)
app.use('/', recoverPassword)

//rotas restritas: verifyToken roda antes de TODAS as rotas do router
app.use('/situations', verifyToken, situations)
app.use('/users', verifyToken, users)
app.use('/product-categories', verifyToken, productCategories)
app.use('/product-situations', verifyToken, productSituations)
app.use('/products', verifyToken, products)

//sempre DEPOIS das rotas
app.use(errorHandler)

const PORT = Number(process.env.PORT) || 8080

//conecta no banco ANTES de subir o servidor
AppDataSource.initialize()
    .then(() => {
        console.log("Conexão com o MySQL estabelecida com sucesso!");
        app.listen(PORT, () => {
            console.log(`Servidor Iniciado na porta ${PORT}: http://localhost:${PORT}`)
        });
    })
    .catch((err) => {
        console.error("Falha ao conectar no MySQL:", err);
        process.exit(1);
    });
