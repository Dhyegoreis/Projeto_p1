import { Not } from "typeorm";
import AppDataSource from "../data-source";
import { paginate } from "./PaginationService";
import { Situation } from "../entities/Situation";

//service: só fala com o banco (o controller cuida de req/res)

const repo = AppDataSource.getRepository(Situation);

type SituationData = { nameSituation: string };

//listar com paginação: os passos ficam no PaginationService (iguais para todas as tabelas)
export async function list(page: number, limit: number) {
    return paginate(repo, page, limit, { order: { id: "ASC" } });
}

export async function findById(id: number) {
    return repo.findOneBy({ id });
}

//duplicidade: existe situação com esse nome?
//ignoreId (só no PUT) = ignora o próprio registro → WHERE nameSituation = ? AND id <> ?
export async function findByName(nameSituation: string, ignoreId?: number) {
    if (ignoreId) return repo.findOne({ where: { nameSituation, id: Not(ignoreId) } });
    return repo.findOne({ where: { nameSituation } });
}

export async function create(data: SituationData) {
    return repo.save(repo.create(data));
}

export async function update(id: number, data: SituationData) {
    const item = await repo.findOneBy({ id });
    if (!item) return null;
    repo.merge(item, data);
    return repo.save(item);
}

export async function remove(id: number) {
    const result = await repo.delete(id);
    return result.affected === 1;
}
