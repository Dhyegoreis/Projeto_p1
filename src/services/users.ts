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

//criar recebe a senha em texto: o hook @BeforeInsert da entidade gera o hash
//repo.create é obrigatório: o hook só roda em instância da entidade, não em objeto comum
export async function create(data: UserData & { password: string }) {
    const user = await repo.save(repo.create(data));
    //busca de novo para devolver sem a senha (select: false)
    return findById(user.id);
}

//troca só a senha (rota PATCH): o hook @BeforeUpdate gera o hash
export async function updatePassword(id: number, password: string) {
    const user = await repo.findOneBy({ id });
    if (!user) return null;
    user.password = password;
    return repo.save(user);
}

//recuperação (aula 19): grava a chave no usuário
export async function saveRecoverPassword(id: number, recoverPassword: string) {
    await repo.update(id, { recoverPassword });
}

//recuperação (aula 21): busca pelos DOIS campos juntos → só acha se a chave for desse e-mail
export async function findByRecoverPassword(email: string, recoverPassword: string) {
    return repo.findOne({ where: { email, recoverPassword } });
}

//recuperação (aula 21): grava a senha nova e apaga a chave (não pode ser reutilizada)
export async function resetPassword(user: User, password: string) {
    user.password = password; //o hook @BeforeUpdate gera o hash
    user.recoverPassword = null;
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
