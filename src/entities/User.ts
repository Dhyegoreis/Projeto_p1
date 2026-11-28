import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Relation } from "typeorm";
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
    @Column({ type: "varchar", length: 255 })
    password!: string;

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
}
