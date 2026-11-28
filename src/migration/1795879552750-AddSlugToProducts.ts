import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

//migration de ALTERAÇÃO: adiciona a coluna slug (única e não nula) em products
//a coluna não aceita nulo → a tabela precisa estar vazia (TRUNCATE) antes de rodar

export class AddSlugToProducts1795879552750 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn("products", new TableColumn({
            name: "slug", type: "varchar", length: "255", isNullable: false, isUnique: true,
        }));
        //posiciona a coluna depois do nome (o índice UNIQUE continua; NOT NULL precisa ser repetido)
        await queryRunner.query("ALTER TABLE `products` MODIFY COLUMN `slug` VARCHAR(255) NOT NULL AFTER `name`");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn("products", "slug");
    }

}
