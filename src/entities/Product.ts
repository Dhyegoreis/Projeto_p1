import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, Relation } from "typeorm";
import { ProductSituation } from "./ProductSituation";
import { ProductCategory } from "./ProductCategory";

//N products → 1 situação de produto e N products → 1 categoria
//(lado "muitos": aqui ficam as duas FKs)

@Entity("products")
export class Product {

    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 255 })
    name!: string;

    //nome em formato de URL: "Camiseta Azul" → "camiseta-azul"
    @Column({ type: "varchar", length: 255, unique: true })
    slug!: string;

    @Column({ type: "longtext" })
    description!: string;

    //DECIMAL(10,2): 10 dígitos no total, 2 depois da vírgula
    //o driver do MySQL devolve DECIMAL como texto ("49.90") para não perder precisão
    @Column({ type: "decimal", precision: 10, scale: 2 })
    price!: number;

    @Column({ type: "int" })
    productSituationId!: number;

    @Column({ type: "int" })
    productCategoryId!: number;

    @CreateDateColumn({ type: "timestamp" })
    createdAt!: Date;

    @UpdateDateColumn({ type: "timestamp" })
    updatedAt!: Date;

    @ManyToOne(() => ProductSituation, (productSituation) => productSituation.products)
    @JoinColumn({ name: "productSituationId" })
    productSituation!: Relation<ProductSituation>;

    @ManyToOne(() => ProductCategory, (productCategory) => productCategory.products)
    @JoinColumn({ name: "productCategoryId" })
    productCategory!: Relation<ProductCategory>;
}
