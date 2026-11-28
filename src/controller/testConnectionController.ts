import express, { Request, Response } from "express";

//rota aberta (sem login): só confirma que a API está no ar
//GET /test-connection

const router = express.Router()

router.get("/", (req: Request, res: Response) => {
    res.status(200).json({ message: "Conexão com a API realizada com sucesso" });
})

export default router
