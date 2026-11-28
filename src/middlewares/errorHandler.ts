import { Request, Response, NextFunction } from "express";
import * as yup from "yup";

//middleware de erro: 4 parâmetros e registrado DEPOIS das rotas.
//No Express 5, erro dentro de rota async chega aqui sozinho (sem try/catch).

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
    //Yup reprovou o body: erro do usuário → 400 com a lista de mensagens
    if (err instanceof yup.ValidationError) {
        return res.status(400).json({ message: err.errors });
    }
    //1452: FK aponta para um registro que não existe (ex.: situationId 99)
    if (err.errno === 1452) {
        return res.status(400).json({ message: "Registro relacionado não existe" });
    }
    //1451: tentou apagar um "pai" que ainda tem "filhos" (ex.: situação com users)
    if (err.errno === 1451) {
        return res.status(400).json({ message: "Registro em uso, não pode ser excluído" });
    }
    //JSON mal escrito no body
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "JSON inválido" });
    }
    console.error(err);
    res.status(500).json({ message: "Erro interno do servidor" });
}
