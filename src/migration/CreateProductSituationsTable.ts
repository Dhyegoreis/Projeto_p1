import { MigrationInterface, QueryRunner, Table } from "typeorm";

//tabela "pai": 1 situação de produto → N products (a FK fica em products.productSituationId)

export class CreateProductSituationsTable1792361858409 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(new Table({
            name: "product_situations",
            columns: [
                { name: "id", type: "int", isPrimary: true, isGenerated: true, generationStrategy: "increment" },
                { name: "name", type: "varchar", length: "255" },
                { name: "createdAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)" },
                { name: "updatedAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)", onUpdate: "CURRENT_TIMESTAMP(6)" },
            ],
        }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable("product_situations");
    }

}
