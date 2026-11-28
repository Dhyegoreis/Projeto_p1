import { Not } from "typeorm";
import AppDataSource from "../data-source";
import { paginate } from "./PaginationService";
import { User } from "../entities/User";

//service: só fala com o banco (o controller cuida de req/res)

const repo = AppDataSource.getRepository(User);

type UserData = { name: string; email: string; situationId: number };

//listar com paginação: os passos ficam no PaginationService (iguais para todas as tabelas)
export async function list(page: number, limit: number) {
    //id decrescente: os mais novos aparecem primeiro
    return paginate(repo, page, limit, { order: { id: "DESC" }, relations: { situation: true } });
}

export async function findById(id: number) {
    return repo.findOne({ where: { id }, relations: { situation: true } });
}

//duplicidade: existe usuário com esse e-mail?
//ignoreId (só no PUT) = ignora o próprio registro → WHERE email = ? AND id <> ?
export async function findByEmail(email: string, ignoreId?: number) {
    if (ignoreId) return repo.findOne({ where: { email, id: Not(ignoreId) } });
    return repo.findOne({ where: { email } });
}

//criar recebe também a senha (já em hash, vinda do controller)
export async function create(data: UserData & { password: string }) {
    return repo.save(repo.create(data));
}

//troca só a senha (rota PATCH)
export async function updatePassword(id: number, password: string) {
    const user = await repo.findOneBy({ id });
    if (!user) return null;
    user.password = password;
    return repo.save(user);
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
