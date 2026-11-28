import express, { Request, Response } from "express";
import * as yup from "yup";
import crypto from "crypto";
import nodemailer from "nodemailer";
import * as service from "../services/users";

//recuperação de senha (rotas abertas: quem esqueceu a senha não tem token)
//1. POST /recover-password          → gera a chave e envia o link por e-mail
//2. POST /validate-recover-password → confere se a chave é válida
//3. PUT  /update-password           → grava a senha nova e apaga a chave

const router = express.Router()

//aula 19 + 20: pedir recuperação
router.post("/recover-password", async (req: Request, res: Response) => {
    const { email, urlRecoverPassword } = req.body ?? {};

    await yup.object().shape({
        email: yup.string()
            .required("O campo e-mail é obrigatório!")
            .email("O campo e-mail deve ser um e-mail válido!"),
        urlRecoverPassword: yup.string()
            .required("O campo URL é obrigatório!"),
    }).validate({ email, urlRecoverPassword }, { abortEarly: false });

    const user = await service.findByEmail(email);
    if (!user) return res.status(400).json({ message: "Nenhum usuário encontrado com esse e-mail!" });

    //aula 19: chave aleatória (32 bytes → 64 caracteres hexadecimais) gravada em recoverPassword
    const recoverPassword = crypto.randomBytes(32).toString("hex");
    await service.saveRecoverPassword(user.id, recoverPassword);

    //link que o usuário recebe: o front lê email e key da URL
    const url = `${urlRecoverPassword}?email=${encodeURIComponent(email)}&key=${recoverPassword}`;

    //aula 20: envio com Nodemailer (credenciais do Mailtrap no .env)
    const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: Number(process.env.EMAIL_PORT),
        secure: false,
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });

    const message = {
        from: process.env.EMAIL_FROM,
        to: user.email,
        subject: "Recuperar senha",
        text: `Prezado(a) ${user.name}\n\nClique no link para criar uma nova senha: ${url}`,      //versão texto: \n
        html: `Prezado(a) ${user.name}<br><br>Clique no link para criar uma nova senha: ${url}`, //versão HTML: <br>
    };

    try {
        await transporter.sendMail(message);
    } catch {
        return res.status(400).json({ message: `E-mail não enviado, tente novamente ou entre em contato: ${process.env.EMAIL_ADM}` });
    }

    res.json({ message: "Enviado e-mail com instruções para recuperar a senha. Acesse a sua caixa de e-mail!" });
})

//aula 21: validar a chave (o front usa para decidir se mostra o formulário de nova senha)
router.post("/validate-recover-password", async (req: Request, res: Response) => {
    const { email, recoverPassword } = req.body ?? {};

    await yup.object().shape({
        email: yup.string().required("O campo e-mail é obrigatório!"),
        recoverPassword: yup.string().required("O campo chave é obrigatório!"),
    }).validate({ email, recoverPassword }, { abortEarly: false });

    if (!(await service.findByRecoverPassword(email, recoverPassword))) {
        return res.status(400).json({ message: "A chave recuperar senha é inválida!" });
    }

    res.json({ message: "A chave recuperar senha é válida!" });
})

//aula 21: gravar a senha nova
router.put("/update-password", async (req: Request, res: Response) => {
    const { email, recoverPassword, password } = req.body ?? {};

    await yup.object().shape({
        email: yup.string().required("O campo e-mail é obrigatório!"),
        recoverPassword: yup.string().required("O campo chave é obrigatório!"),
        password: yup.string()
            .required("O campo senha é obrigatório!")
            .min(6, "O campo senha deve ter no mínimo 6 caracteres!"),
    }).validate({ email, recoverPassword, password }, { abortEarly: false });

    const user = await service.findByRecoverPassword(email, recoverPassword);
    if (!user) return res.status(400).json({ message: "A chave recuperar senha é inválida!" });

    //senha nova (hash pelo hook) + recoverPassword = null
    await service.resetPassword(user, password);

    res.json({ message: "Senha atualizada com sucesso!" });
})

export default router
