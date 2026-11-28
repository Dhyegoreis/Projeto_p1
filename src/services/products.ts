import { Not } from "typeorm";
import AppDataSource from "../data-source";
import { paginate } from "./PaginationService";
import { Product } from "../entities/Product";

//service: só fala com o banco (o controller cuida de req/res)

const repo = AppDataSource.getRepository(Product);

type ProductData = { name: string; slug: string; description: string; price: number; productSituationId: number; productCategoryId: number };

//listar com paginação: os passos ficam no PaginationService (iguais para todas as tabelas)
export async function list(page: number, limit: number) {
    return paginate(repo, page, limit, { order: { id: "ASC" }, relations: { productSituation: true, productCategory: true } });
}

export async function findById(id: number) {
    return repo.findOne({ where: { id }, relations: { productSituation: true, productCategory: true } });
}

//duplicidade: existe produto com esse slug?
//ignoreId (só no PUT) = ignora o próprio registro → WHERE slug = ? AND id <> ?
export async function findBySlug(slug: string, ignoreId?: number) {
    if (ignoreId) return repo.findOne({ where: { slug, id: Not(ignoreId) } });
    return repo.findOne({ where: { slug } });
}

export async function create(data: ProductData) {
    return repo.save(repo.create(data));
}

export async function update(id: number, data: ProductData) {
    const product = await repo.findOneBy({ id });
    if (!product) return null;
    repo.merge(product, data);
    return repo.save(product);
}

export async function remove(id: number) {
    const result = await repo.delete(id);
    return result.affected === 1;
}
