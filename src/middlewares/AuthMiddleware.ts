import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

//Request do Express + o usuário que o token identificou
export interface AuthRequest extends Request {
    user?: { id: number };
}

//middleware: roda ANTES do controller nas rotas restritas
//sem token válido → 401 e o controller nem é chamado
export function verifyToken(req: AuthRequest, res: Response, next: NextFunction) {
    //o token chega no cabeçalho: Authorization: Bearer eyJhbGci...
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "Token inválido ou expirado!" });

    //separa "Bearer" do token
    const [bearer, token] = authHeader.split(" ");
    if (!token || bearer.toLowerCase() !== "bearer") return res.status(401).json({ message: "Token inválido!" });

    try {
        //confere a assinatura com o JWT_SECRET e se não expirou (senão lança erro)
        const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: number };
        req.user = { id: decoded.id };
        next(); //libera para o controller
    } catch {
        return res.status(401).json({ message: "Token inválido ou expirado!" });
    }
}
