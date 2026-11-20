// porta definida no .env (PORT), padrão 8080

//imports

import "dotenv/config";
import express from "express";

//criar aplicação

const app = express()

//transforma o corpo JSON da requisição em req.body
app.use(express.json())

//controller
import login from "./controller/login";
import situations from "./controller/situationsController";
import users from "./controller/usersController";
import productCategories from "./controller/productCategoriesController";
import productSituations from "./controller/productSituationsController";
import products from "./controller/productsController";

//middleware de erro
import { errorHandler } from "./middlewares/errorHandler";

//conexão com o banco (TypeORM)
import AppDataSource from "./data-source";

app.use('/', login)
app.use('/situations', situations)
app.use('/users', users)
app.use('/product-categories', productCategories)
app.use('/product-situations', productSituations)
app.use('/products', products)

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
//p2 testaNDO AULA