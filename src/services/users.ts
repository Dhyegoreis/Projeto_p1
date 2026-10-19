import AppDataSource from "../data-source";
import { paginate } from "./PaginationService";
import { User } from "../entities/User";

//service: só fala com o banco (o controller cuida de req/res)

const repo = AppDataSource.getRepository(User);

type UserData = { name: string; email: string; situationId: number };

//listar com paginação: os passos ficam no PaginationService (iguais para todas as tabelas)
export async function list(page: number, limit: number) {
    return paginate(repo, page, limit, { order: { id: "ASC" }, relations: { situation: true } });
}

export async function findById(id: number) {
    return repo.findOne({ where: { id }, relations: { situation: true } });
}

export async function create(data: UserData) {
    return repo.save(repo.create(data));
}

export async function update(id: number, data: UserData) {
    const user = await repo.findOneBy({ id });
    if (!user) return null;
    repo.merge(user, data);
    return repo.save(user);
}

export async function remove(id: number) {
    const result = await repo.delete(id);
    //affected = quantas linhas foram apagadas (0 = não existia)
    return result.affected === 1;
}
