import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

//migration de ALTERAÇÃO: adiciona description e price em products (colunas do diagrama)
//as duas não aceitam nulo → a tabela precisa estar vazia (TRUNCATE) antes de rodar
//price: o diagrama mostra DECIMAL(2) (máx. 99); usamos DECIMAL(10,2) → até 99999999.99

export class AddDescriptionAndPriceToProducts1795881407330 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumns("products", [
            new TableColumn({ name: "description", type: "longtext", isNullable: false }),
            new TableColumn({ name: "price", type: "decimal", precision: 10, scale: 2, isNullable: false }),
        ]);
        //posiciona depois do slug (NOT NULL repetido: MODIFY redefine a coluna inteira)
        await queryRunner.query("ALTER TABLE `products` MODIFY COLUMN `description` LONGTEXT NOT NULL AFTER `slug`");
        await queryRunner.query("ALTER TABLE `products` MODIFY COLUMN `price` DECIMAL(10,2) NOT NULL AFTER `description`");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn("products", "price");
        await queryRunner.dropColumn("products", "description");
    }

}
