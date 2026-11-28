import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Relation, BeforeInsert, BeforeUpdate } from "typeorm";
import bcrypt from "bcryptjs";
import { Situation } from "./Situation";

//N users → 1 situação (lado "muitos": aqui fica a FK situationId)

@Entity("users")
export class User {

    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 255 })
    name!: string;

    @Column({ type: "varchar", length: 255 })
    email!: string;

    //guarda só o hash bcrypt, nunca a senha em texto puro
    //select: false → não vem nas consultas (nem aparece nas respostas da API);
    //quem precisa (login) pede explicitamente com select
    @Column({ type: "varchar", length: 255, select: false })
    password!: string;

    //chave de recuperação de senha: nula até alguém pedir para recuperar
    @Column({ type: "varchar", length: 255, nullable: true, select: false })
    recoverPassword!: string | null;

    //a FK como número: permite criar um user só com { "situationId": 1 }
    @Column({ type: "int" })
    situationId!: number;

    @CreateDateColumn({ type: "timestamp" })
    createdAt!: Date;

    @UpdateDateColumn({ type: "timestamp" })
    updatedAt!: Date;

    //a mesma FK como objeto: permite trazer a situação junto na consulta
    @ManyToOne(() => Situation, (situation) => situation.users)
    @JoinColumn({ name: "situationId" })
    situation!: Relation<Situation>;

    //hook: o TypeORM chama antes de todo INSERT e UPDATE feito com save()
    //→ toda senha gravada vira hash aqui, sem repetir bcrypt.hash nos controllers
    //só roda se a senha foi preenchida (com select: false, um user buscado no banco vem sem senha)
    @BeforeInsert()
    @BeforeUpdate()
    async hashPassword(): Promise<void> {
        if (this.password) {
            this.password = await bcrypt.hash(this.password, 10);
        }
    }

    //login: compara a senha digitada com o hash salvo
    async comparePassword(password: string): Promise<boolean> {
        return bcrypt.compare(password, this.password);
    }
}
