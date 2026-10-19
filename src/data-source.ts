import "reflect-metadata";
import "dotenv/config";
import { DataSource } from "typeorm";
import { Situation } from "./entities/Situation";
import { User } from "./entities/User";
import { ProductCategory } from "./entities/ProductCategory";
import { ProductSituation } from "./entities/ProductSituation";
import { Product } from "./entities/Product";

//conexão com o MySQL via TypeORM (substitui o pool do mysql2)

const AppDataSource = new DataSource({
    type: "mysql",
    host: process.env.DB_HOST ?? "localhost",
    port: Number(process.env.DB_PORT ?? 3306),
    username: process.env.DB_USER ?? "",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "",
    entities: [Situation, User, ProductCategory, ProductSituation, Product],
    //__dirname = pasta deste arquivo já compilado (dist) → dist/migration/*.js
    migrations: [__dirname + "/migration/*.js"],
    //NUNCA true quando usamos migrations: recria o schema e pode apagar dados
    synchronize: false,
    logging: ["error"],
});

//o CLI do TypeORM exige um único export de DataSource neste arquivo
export default AppDataSource;
