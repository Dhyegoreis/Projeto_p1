import { MigrationInterface, QueryRunner, Table } from "typeorm";

//N products → 1 situação de produto e N products → 1 categoria:
//as duas FKs ficam do lado "muitos" (products)

export class CreateProductsTable1792361858712 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(new Table({
            name: "products",
            columns: [
                { name: "id", type: "int", isPrimary: true, isGenerated: true, generationStrategy: "increment" },
                { name: "name", type: "varchar", length: "255" },
                { name: "productSituationId", type: "int" },
                { name: "productCategoryId", type: "int" },
                { name: "createdAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)" },
                { name: "updatedAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)", onUpdate: "CURRENT_TIMESTAMP(6)" },
            ],
            foreignKeys: [
                { columnNames: ["productSituationId"], referencedTableName: "product_situations", referencedColumnNames: ["id"] },
                { columnNames: ["productCategoryId"], referencedTableName: "product_categories", referencedColumnNames: ["id"] },
            ],
        }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable("products");
    }

}
