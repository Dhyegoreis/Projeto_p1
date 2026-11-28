import jwt from "jsonwebtoken";
import AppDataSource from "../data-source";
import { User } from "../entities/User";

//serviço de autenticação: confere e-mail + senha e gera o token JWT

const repo = AppDataSource.getRepository(User);

export async function login(email: string, password: string) {
    //1. e-mail e senha são obrigatórios
    if (!email || !password) {
        return { status: 400, message: "E-mail e senha são obrigatórios" };
    }

    //2. busca o usuário pelo e-mail
    //password tem select: false na entidade → aqui pedimos ela explicitamente
    const user = await repo.findOne({
        where: { email },
        select: { id: true, name: true, email: true, password: true },
    });

    //3 e 4. usuário não existe OU senha errada → MESMA mensagem
    //(assim ninguém descobre quais e-mails estão cadastrados)
    if (!user || !(await user.comparePassword(password))) {
        return { status: 401, message: "Usuário ou senha inválidos" };
    }

    //5. gera o token: guarda só o id do usuário e expira em 7 dias
    //(7d é para desenvolvimento; em produção, no máximo 1 dia ou poucas horas)
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET as string, { expiresIn: "7d" });

    return { status: 200, user: { id: user.id, name: user.name, email: user.email, token } };
}
