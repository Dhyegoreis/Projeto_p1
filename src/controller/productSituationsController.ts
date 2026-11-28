import express, { Request, Response, NextFunction } from "express";
import * as yup from "yup";
import * as service from "../services/productSituations";

//rotas de /product-situations

const router = express.Router()

//schema do Yup: regras de formato do body (usado no POST e no PUT)
const schema = yup.object().shape({
    name: yup.string()
        .required("O campo nome é obrigatório!")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres!"),
});

//vale para toda rota com :id → se não for número, nem chega no banco
router.param("id", (req: Request, res: Response, next: NextFunction, id: string) => {
    if (!Number.isInteger(Number(id))) return res.status(400).json({ message: "id deve ser um número" });
    next();
})

//listar com paginação: GET /product-situations?page=1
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
    if (!item) return res.status(404).json({ message: "Situação de produto não encontrada" });
    res.json(item);
})

router.post("/", async (req: Request, res: Response) => {
    const { name } = req.body ?? {};

    //1ª camada: formato (falhou → ValidationError → errorHandler → 400)
    await schema.validate({ name }, { abortEarly: false });

    //2ª camada: duplicidade no banco
    if (await service.findByName(name)) {
        return res.status(400).json({ message: "Já existe uma situação de produto cadastrada com esse nome!" });
    }

    res.status(201).json(await service.create({ name }));
})

router.put("/:id", async (req: Request, res: Response) => {
    const { name } = req.body ?? {};

    await schema.validate({ name }, { abortEarly: false });

    //existe OUTRO registro com esse nome? (Not(id) ignora o próprio)
    if (await service.findByName(name, Number(req.params.id))) {
        return res.status(400).json({ message: "Já existe uma situação de produto cadastrada com esse nome!" });
    }

    const item = await service.update(Number(req.params.id), { name });
    if (!item) return res.status(404).json({ message: "Situação de produto não encontrada" });
    res.json(item);
})

router.delete("/:id", async (req: Request, res: Response) => {
    const deleted = await service.remove(Number(req.params.id));
    if (!deleted) return res.status(404).json({ message: "Situação de produto não encontrada" });
    res.status(204).send();
})

export default router
