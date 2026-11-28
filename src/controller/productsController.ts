import express, { Request, Response, NextFunction } from "express";
import * as yup from "yup";
import slugify from "slugify";
import * as service from "../services/products";

//rotas de /products

const router = express.Router()

//schema do Yup: regras de formato do body (usado no POST e no PUT)
const schema = yup.object().shape({
    name: yup.string()
        .required("O campo nome é obrigatório!")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres!"),
    description: yup.string()
        .required("O campo descrição é obrigatório!"),
    price: yup.number()
        .typeError("O campo preço deve ser um número!")
        .required("O campo preço é obrigatório!")
        .positive("O campo preço deve ser maior que zero!"),
    productSituationId: yup.number()
        .typeError("O campo situação do produto deve ser um número!")
        .required("O campo situação do produto é obrigatório!"),
    productCategoryId: yup.number()
        .typeError("O campo categoria deve ser um número!")
        .required("O campo categoria é obrigatório!"),
});

//vale para toda rota com :id → se não for número, nem chega no banco
router.param("id", (req: Request, res: Response, next: NextFunction, id: string) => {
    if (!Number.isInteger(Number(id))) return res.status(400).json({ message: "id deve ser um número" });
    next();
})

//listar com paginação: GET /products?page=1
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
    const product = await service.findById(Number(req.params.id));
    if (!product) return res.status(404).json({ message: "Produto não encontrado" });
    res.json(product);
})

router.post("/", async (req: Request, res: Response) => {
    const { name, description, price, productSituationId, productCategoryId } = req.body ?? {};

    //1ª camada: formato (falhou → ValidationError → errorHandler → 400)
    await schema.validate({ name, description, price, productSituationId, productCategoryId }, { abortEarly: false });

    //gera o slug a partir do nome: "Camiseta Azul" → "camiseta-azul"
    const slug = slugify(name, { lower: true });

    //2ª camada: slug duplicado (mesmo modelo do e-mail do usuário)
    if (await service.findBySlug(slug)) {
        return res.status(400).json({ message: "Já existe um produto cadastrado com esse nome!" });
    }

    res.status(201).json(await service.create({ name, slug, description, price, productSituationId, productCategoryId }));
})

router.put("/:id", async (req: Request, res: Response) => {
    const { name, description, price, productSituationId, productCategoryId } = req.body ?? {};

    await schema.validate({ name, description, price, productSituationId, productCategoryId }, { abortEarly: false });

    const slug = slugify(name, { lower: true });

    //existe OUTRO produto com esse slug? (Not(id) ignora o próprio)
    if (await service.findBySlug(slug, Number(req.params.id))) {
        return res.status(400).json({ message: "Já existe um produto cadastrado com esse nome!" });
    }

    const product = await service.update(Number(req.params.id), { name, slug, description, price, productSituationId, productCategoryId });
    if (!product) return res.status(404).json({ message: "Produto não encontrado" });
    res.json(product);
})

router.delete("/:id", async (req: Request, res: Response) => {
    const deleted = await service.remove(Number(req.params.id));
    if (!deleted) return res.status(404).json({ message: "Produto não encontrado" });
    res.status(204).send();
})

export default router
