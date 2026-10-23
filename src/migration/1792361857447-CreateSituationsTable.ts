import { MigrationInterface, QueryRunner, Table } from "typeorm";

//tabela "pai": 1 situação → N users (a FK fica em users.situationId)

export class CreateSituationsTable1792361857447 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(new Table({
            name: "situations",
            columns: [
                { name: "id", type: "int", isPrimary: true, isGenerated: true, generationStrategy: "increment" },
                { name: "nameSituation", type: "varchar", length: "255" },
                { name: "createdAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)" },
                { name: "updatedAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)", onUpdate: "CURRENT_TIMESTAMP(6)" },
            ],
        }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropTable("situations");
    }

}
