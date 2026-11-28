import bcrypt from "bcryptjs";
import slugify from "slugify";
import AppDataSource from "./data-source";
import { Situation } from "./entities/Situation";
import { User } from "./entities/User";
import { ProductCategory } from "./entities/ProductCategory";
import { ProductSituation } from "./entities/ProductSituation";
import { Product } from "./entities/Product";

//seed: insere os dados iniciais. Roda com: node dist/run-seeds.js
//Ordem igual à das migrations: primeiro os "pais", depois os "filhos".
//Rodar 2x não duplica: antes de inserir, confere se já existe.

//CommonJS não aceita await fora de função: por isso o seed fica dentro de runSeeds()
const runSeeds = async () => {
    await AppDataSource.initialize();

    const situationRepo = AppDataSource.getRepository(Situation);
    const userRepo = AppDataSource.getRepository(User);
    const categoryRepo = AppDataSource.getRepository(ProductCategory);
    const productSituationRepo = AppDataSource.getRepository(ProductSituation);
    const productRepo = AppDataSource.getRepository(Product);

    //1. situations (pai de users)
    for (const nameSituation of ["Ativo", "Inativo", "Pendente"]) {
        if (!(await situationRepo.findOneBy({ nameSituation }))) {
            await situationRepo.save({ nameSituation });
        }
    }

    //2. product_categories (pai de products)
    for (const name of ["Eletrônicos", "Livros", "Roupas"]) {
        if (!(await categoryRepo.findOneBy({ name }))) {
            await categoryRepo.save({ name });
        }
    }

    //3. product_situations (pai de products)
    for (const name of ["Disponível", "Indisponível"]) {
        if (!(await productSituationRepo.findOneBy({ name }))) {
            await productSituationRepo.save({ name });
        }
    }

    //4. users (filho de situations): busca o id da situação pelo nome
    const ativo = await situationRepo.findOneByOrFail({ nameSituation: "Ativo" });
    const inativo = await situationRepo.findOneByOrFail({ nameSituation: "Inativo" });

    //senha dos seeds também vai em hash (todos com "123456")
    const password = await bcrypt.hash("123456", 10);

    const users = [
        { name: "Ana Souza", email: "ana@email.com", password, situationId: ativo.id },
        { name: "Bruno Lima", email: "bruno@email.com", password, situationId: ativo.id },
        { name: "Carla Dias", email: "carla@email.com", password, situationId: inativo.id },
    ];
    for (const user of users) {
        if (!(await userRepo.findOneBy({ email: user.email }))) {
            await userRepo.save(user);
        }
    }

    //5. products (filho de product_categories e product_situations)
    const eletronicos = await categoryRepo.findOneByOrFail({ name: "Eletrônicos" });
    const livros = await categoryRepo.findOneByOrFail({ name: "Livros" });
    const disponivel = await productSituationRepo.findOneByOrFail({ name: "Disponível" });
    const indisponivel = await productSituationRepo.findOneByOrFail({ name: "Indisponível" });

    const products = [
        { name: "Mouse", productCategoryId: eletronicos.id, productSituationId: disponivel.id },
        { name: "Teclado", productCategoryId: eletronicos.id, productSituationId: indisponivel.id },
        { name: "Dom Casmurro", productCategoryId: livros.id, productSituationId: disponivel.id },
    ];
    for (const product of products) {
        if (!(await productRepo.findOneBy({ name: product.name }))) {
            //slug gerado do nome, igual ao controller
            await productRepo.save({ ...product, slug: slugify(product.name, { lower: true }) });
        }
    }

    console.log("Seed concluído:", {
        situations: await situationRepo.count(),
        users: await userRepo.count(),
        product_categories: await categoryRepo.count(),
        product_situations: await productSituationRepo.count(),
        products: await productRepo.count(),
    });

    await AppDataSource.destroy();
};

runSeeds();
