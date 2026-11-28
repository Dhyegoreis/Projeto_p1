import express, { Router, Request, Response } from "express";
import * as authService from "../services/AuthService";

//criar aplicação

const router = express.Router()

//criando rota principal com o GET

router.get("/", (req:Request, res: Response)=> {
    res.send("Ultima aula")
})

//login: POST /login → recebe e-mail e senha, devolve o token JWT
//o controller só repassa: a lógica está no AuthService
router.post("/login", async (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    const result = await authService.login(email, password);
    if (result.status !== 200) return res.status(result.status).json({ message: result.message });
    res.json(result.user);
})

//exportar a instrução

export default router
