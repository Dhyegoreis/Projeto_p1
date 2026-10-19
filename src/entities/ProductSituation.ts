import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany, Relation } from "typeorm";
import { Product } from "./Product";

//1 situação de produto → N products (lado "um": não tem coluna de FK)

@Entity("product_situations")
export class ProductSituation {

    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 255 })
    name!: string;

    @CreateDateColumn({ type: "timestamp" })
    createdAt!: Date;

    @UpdateDateColumn({ type: "timestamp" })
    updatedAt!: Date;

    @OneToMany(() => Product, (product) => product.productSituation)
    products!: Relation<Product[]>;
}
