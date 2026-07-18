import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSolicitudSoftDelete1784409498720 implements MigrationInterface {
  name = 'AddSolicitudSoftDelete1784409498720';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ADD "deleted_at" TIMESTAMP`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "solicitudes" DROP COLUMN "deleted_at"`,
    );
  }
}
