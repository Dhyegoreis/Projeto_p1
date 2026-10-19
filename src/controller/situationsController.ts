import express, { Request, Response, NextFunction } from "express";
import * as service from "../services/situations";

//rotas de /situations

const router = express.Router()

//vale para toda rota com :id → se não for número, nem chega no banco
router.param("id", (req: Request, res: Response, next: NextFunction, id: string) => {
    if (!Number.isInteger(Number(id))) return res.status(400).json({ message: "id deve ser um número" });
    next();
})

//listar com paginação: GET /situations?page=1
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

router.get("/:id", async (req: Request, res: Response) => {
    const item = await service.findById(Number(req.params.id));
    if (!item) return res.status(404).json({ message: "Situação não encontrada" });
    res.json(item);
})

router.post("/", async (req: Request, res: Response) => {
    const { nameSituation } = req.body ?? {};
    if (!nameSituation) return res.status(400).json({ message: "nameSituation é obrigatório" });
    res.status(201).json(await service.create({ nameSituation }));
})

router.put("/:id", async (req: Request, res: Response) => {
    const { nameSituation } = req.body ?? {};
    if (!nameSituation) return res.status(400).json({ message: "nameSituation é obrigatório" });
    const item = await service.update(Number(req.params.id), { nameSituation });
    if (!item) return res.status(404).json({ message: "Situação não encontrada" });
    res.json(item);
})

router.delete("/:id", async (req: Request, res: Response) => {
    const deleted = await service.remove(Number(req.params.id));
    if (!deleted) return res.status(404).json({ message: "Situação não encontrada" });
    res.status(204).send();
})

export default router
