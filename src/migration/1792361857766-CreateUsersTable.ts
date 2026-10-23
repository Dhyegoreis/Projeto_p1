import { MigrationInterface, QueryRunner, Table } from "typeorm";

//N users → 1 situação: a FK fica do lado "muitos" (users.situationId → situations.id)

export class CreateUsersTable1792361857766 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.createTable(new Table({
            name: "users",
            columns: [
                { name: "id", type: "int", isPrimary: true, isGenerated: true, generationStrategy: "increment" },
                { name: "name", type: "varchar", length: "255" },
                { name: "email", type: "varchar", length: "255" },
                { name: "situationId", type: "int" },
                { name: "createdAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)" },
                { name: "updatedAt", type: "timestamp", precision: 6, default: "CURRENT_TIMESTAMP(6)", onUpdate: "CURRENT_TIMESTAMP(6)" },
            ],
            foreignKeys: [
                { columnNames: ["situationId"], referencedTableName: "situations", referencedColumnNames: ["id"] },
            ],
        }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        //dropTable também remove a FK desta tabela
        await queryRunner.dropTable("users");
    }

}
