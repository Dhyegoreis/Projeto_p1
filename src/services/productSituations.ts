import AppDataSource from "../data-source";
import { paginate } from "./PaginationService";
import { ProductSituation } from "../entities/ProductSituation";

//service: só fala com o banco (o controller cuida de req/res)

const repo = AppDataSource.getRepository(ProductSituation);

type ProductSituationData = { name: string };

//listar com paginação: os passos ficam no PaginationService (iguais para todas as tabelas)
export async function list(page: number, limit: number) {
    return paginate(repo, page, limit, { order: { id: "ASC" } });
}

export async function findById(id: number) {
    return repo.findOneBy({ id });
}

export async function create(data: ProductSituationData) {
    return repo.save(repo.create(data));
}

export async function update(id: number, data: ProductSituationData) {
    const item = await repo.findOneBy({ id });
    if (!item) return null;
    repo.merge(item, data);
    return repo.save(item);
}

export async function remove(id: number) {
    const result = await repo.delete(id);
    return result.affected === 1;
}
