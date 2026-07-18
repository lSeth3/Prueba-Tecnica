import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema1784325164299 implements MigrationInterface {
  name = 'InitSchema1784325164299';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "estados" ("id" SERIAL NOT NULL, "nombre" character varying(30) NOT NULL, "descripcion" text, CONSTRAINT "UQ_73d072a397aa36926ef5e741ceb" UNIQUE ("nombre"), CONSTRAINT "PK_3d9a9f2658d5086012f27924d30" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "estado_transiciones" ("id" SERIAL NOT NULL, "rol_requerido" character varying(20) NOT NULL, "estado_origen_id" integer NOT NULL, "estado_destino_id" integer NOT NULL, CONSTRAINT "UQ_345941334c077e923893bc818c0" UNIQUE ("estado_origen_id", "estado_destino_id"), CONSTRAINT "PK_e99ac363ae98d58845f54655465" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."rol_usuario" AS ENUM('empleado', 'aprobador')`,
    );
    await queryRunner.query(
      `CREATE TABLE "usuarios" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nombre" character varying(120) NOT NULL, "email" character varying NOT NULL, "password_hash" character varying NOT NULL, "rol" "public"."rol_usuario" NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_446adfc18b35418aac32ae0b7b5" UNIQUE ("email"), CONSTRAINT "PK_d7281c63c176e152e4c531594a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tipo_solicitud" AS ENUM('transporte', 'permiso', 'insumo')`,
    );
    await queryRunner.query(
      `CREATE TABLE "solicitudes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tipo" "public"."tipo_solicitud" NOT NULL, "titulo" character varying(150) NOT NULL, "descripcion" text, "recurso" character varying(120) NOT NULL, "fecha_inicio" TIMESTAMP WITH TIME ZONE NOT NULL, "fecha_fin" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "estado_id" integer NOT NULL, "solicitante_id" uuid NOT NULL, "aprobador_id" uuid, CONSTRAINT "PK_8c7e99758c774b801853b538647" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "estado_transiciones" ADD CONSTRAINT "FK_cda2b507351031e1ae34147814a" FOREIGN KEY ("estado_origen_id") REFERENCES "estados"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "estado_transiciones" ADD CONSTRAINT "FK_b3faf640b13cfe48adc4bc68313" FOREIGN KEY ("estado_destino_id") REFERENCES "estados"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ADD CONSTRAINT "FK_a8e723c7042d4b242757ecd252c" FOREIGN KEY ("estado_id") REFERENCES "estados"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ADD CONSTRAINT "FK_48684917071ccf1573c15bb7cf0" FOREIGN KEY ("solicitante_id") REFERENCES "usuarios"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" ADD CONSTRAINT "FK_1f65287d8b754b5bd09334e0520" FOREIGN KEY ("aprobador_id") REFERENCES "usuarios"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "solicitudes" DROP CONSTRAINT "FK_1f65287d8b754b5bd09334e0520"`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" DROP CONSTRAINT "FK_48684917071ccf1573c15bb7cf0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "solicitudes" DROP CONSTRAINT "FK_a8e723c7042d4b242757ecd252c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estado_transiciones" DROP CONSTRAINT "FK_b3faf640b13cfe48adc4bc68313"`,
    );
    await queryRunner.query(
      `ALTER TABLE "estado_transiciones" DROP CONSTRAINT "FK_cda2b507351031e1ae34147814a"`,
    );
    await queryRunner.query(`DROP TABLE "solicitudes"`);
    await queryRunner.query(`DROP TYPE "public"."tipo_solicitud"`);
    await queryRunner.query(`DROP TABLE "usuarios"`);
    await queryRunner.query(`DROP TYPE "public"."rol_usuario"`);
    await queryRunner.query(`DROP TABLE "estado_transiciones"`);
    await queryRunner.query(`DROP TABLE "estados"`);
  }
}
