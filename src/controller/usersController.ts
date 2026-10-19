import express, { Request, Response, NextFunction } from "express";
import * as service from "../services/users";

//rotas de /users: lê a requisição, chama o service e responde com o status certo

const router = express.Router()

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
    const { name, email, situationId } = req.body ?? {};
    if (!name || !email || !situationId) {
        return res.status(400).json({ message: "name, email e situationId são obrigatórios" });
    }
    res.status(201).json(await service.create({ name, email, situationId }));
})

//atualizar: PUT /users/1
router.put("/:id", async (req: Request, res: Response) => {
    const { name, email, situationId } = req.body ?? {};
    if (!name || !email || !situationId) {
        return res.status(400).json({ message: "name, email e situationId são obrigatórios" });
    }
    const user = await service.update(Number(req.params.id), { name, email, situationId });
    if (!user) return res.status(404).json({ message: "Usuário não encontrado" });
    res.json(user);
})

//excluir: DELETE /users/1
router.delete("/:id", async (req: Request, res: Response) => {
    const deleted = await service.remove(Number(req.params.id));
    if (!deleted) return res.status(404).json({ message: "Usuário não encontrado" });
    res.status(204).send();
})

export default router
