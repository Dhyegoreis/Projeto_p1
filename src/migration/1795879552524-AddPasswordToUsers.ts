import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

//migration de ALTERAÇÃO: adiciona a coluna password na tabela users que já existe
//a coluna não aceita nulo → a tabela precisa estar vazia (TRUNCATE) antes de rodar

export class AddPasswordToUsers1795879552524 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn("users", new TableColumn({
            name: "password", type: "varchar", length: "255", isNullable: false,
        }));
        //posiciona a coluna depois do e-mail (NOT NULL repetido: MODIFY redefine a coluna inteira)
        await queryRunner.query("ALTER TABLE `users` MODIFY COLUMN `password` VARCHAR(255) NOT NULL AFTER `email`");
    }

    //rollback: desfaz o que o up fez
    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn("users", "password");
    }

}
