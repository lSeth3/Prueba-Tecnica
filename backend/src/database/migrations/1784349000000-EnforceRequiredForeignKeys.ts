import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnforceRequiredForeignKeys1784349000000 implements MigrationInterface {
  name = 'EnforceRequiredForeignKeys1784349000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "estado_transiciones" ALTER COLUMN "estado_origen_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estado_transiciones" ALTER COLUMN "estado_destino_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ALTER COLUMN "estado_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ALTER COLUMN "solicitante_id" SET NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ALTER COLUMN "solicitante_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ALTER COLUMN "estado_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estado_transiciones" ALTER COLUMN "estado_destino_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "estado_transiciones" ALTER COLUMN "estado_origen_id" DROP NOT NULL`,
    );
  }
}
