import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

//migration de ALTERAÇÃO: adiciona recoverPassword em users
//aceita nulo (fica vazia até alguém pedir recuperação) → NÃO precisa de TRUNCATE

export class AddRecoverPasswordToUsers1795880856745 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn("users", new TableColumn({
            name: "recoverPassword", type: "varchar", length: "255", isNullable: true,
        }));
        //posiciona depois da senha (NULL repetido: MODIFY redefine a coluna inteira)
        await queryRunner.query("ALTER TABLE `users` MODIFY COLUMN `recoverPassword` VARCHAR(255) NULL AFTER `password`");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn("users", "recoverPassword");
    }

}
