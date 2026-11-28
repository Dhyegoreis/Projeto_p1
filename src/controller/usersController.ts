import express, { Request, Response, NextFunction } from "express";
import * as yup from "yup";
import bcrypt from "bcryptjs";
import * as service from "../services/users";

//rotas de /users: lê a requisição, chama o service e responde com o status certo

const router = express.Router()

//schema do Yup: regras de formato do body (usado no PUT; o POST junta com o passwordSchema)
const schema = yup.object().shape({
    name: yup.string()
        .required("O campo nome é obrigatório!")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres!"),
    email: yup.string()
        .required("O campo e-mail é obrigatório!")
        .email("O campo e-mail deve ser um e-mail válido!"),
    situationId: yup.number()
        .typeError("O campo situação deve ser um número!")
        .required("O campo situação é obrigatório!"),
});

//regra da senha: usada no POST (junto com o schema) e no PATCH (sozinha)
const passwordSchema = yup.object().shape({
    password: yup.string()
        .required("O campo senha é obrigatório!")
        .min(6, "O campo senha deve ter no mínimo 6 caracteres!"),
});

//vale para toda rota com :id → se não for número, nem chega no banco
router.param("id", (req: Request, res: Response, next: NextFunction, id: string) => {
    if (!Number.isInteger(Number(id))) return res.status(400).json({ message: "id deve ser um número" });
    next();
})

//listar com paginação: GET /users?page=1
router.get("/", async (req: Request, res: Response) => {
    //receber o número da página; página 1 é o padrão
    const page = Number(req.query.page) || 1;

    //definir o limite de registros por página
    const limit = 10;

    //os outros passos (contar, validar, calcular offset, buscar) estão no PaginationService
    const result = await service.list(page, limit);
    if (result.error) return res.status(result.status).json({ message: result.error });
    res.json({ data: result.data, meta: result.meta });
})

//buscar um: GET /users/1
router.get("/:id", async (req: Request, res: Response) => {
    const user = await service.findById(Number(req.params.id));
    if (!user) return res.status(404).json({ message: "Usuário não encontrado" });
    res.json(user);
})

//criar: POST /users
router.post("/", async (req: Request, res: Response) => {
    const { name, email, situationId, password } = req.body ?? {};

    //1ª camada: formato (falhou → ValidationError → errorHandler → 400)
    //concat junta os dois schemas: todos os erros saem numa resposta só
    await schema.concat(passwordSchema).validate({ name, email, situationId, password }, { abortEarly: false });

    //2ª camada: e-mail duplicado
    if (await service.findByEmail(email)) {
        return res.status(400).json({ message: "Já existe um usuário cadastrado com esse e-mail!" });
    }

    //criptografa a senha antes de salvar (10 = custo do hash / salt rounds)
    const hash = await bcrypt.hash(password, 10);

    res.status(201).json(await service.create({ name, email, situationId, password: hash }));
})

//atualizar: PUT /users/1
router.put("/:id", async (req: Request, res: Response) => {
    const { name, email, situationId } = req.body ?? {};

    await schema.validate({ name, email, situationId }, { abortEarly: false });

    //existe OUTRO usuário com esse e-mail? (Not(id) ignora o próprio)
    if (await service.findByEmail(email, Number(req.params.id))) {
        return res.status(400).json({ message: "Já existe um usuário cadastrado com esse e-mail!" });
    }

    const user = await service.update(Number(req.params.id), { name, email, situationId });
    if (!user) return res.status(404).json({ message: "Usuário não encontrado" });
    res.json(user);
})

//trocar senha: PATCH /users/1/password → recebe só { "password": "..." }
router.patch("/:id/password", async (req: Request, res: Response) => {
    const { password } = req.body ?? {};

    await passwordSchema.validate({ password }, { abortEarly: false });

    const hash = await bcrypt.hash(password, 10);

    const user = await service.updatePassword(Number(req.params.id), hash);
    if (!user) return res.status(404).json({ message: "Usuário não encontrado" });
    res.json({ message: "Senha alterada com sucesso!" });
})

//excluir: DELETE /users/1
router.delete("/:id", async (req: Request, res: Response) => {
    const deleted = await service.remove(Number(req.params.id));
    if (!deleted) return res.status(404).json({ message: "Usuário não encontrado" });
    res.status(204).send();
})

export default router
