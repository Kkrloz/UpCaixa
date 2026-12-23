-- CreateTable
CREATE TABLE "Usuario" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL DEFAULT 'Administrador',
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- Perfil padrão já cadastrado: admin@restaurante.com (senha 250875, hash scrypt)
INSERT INTO "Usuario" ("nome", "email", "senhaHash", "criadoEm", "atualizadoEm")
VALUES (
    'Administrador',
    'admin@restaurante.com',
    'scrypt$f88ab2342353ef62c17541062c36ebdc$53ca545de132de12d958f8b20a4a1020ba35adfd00a9969d8fb6812c06237ac475a59b714c9b2b757a4a4e873b303a963685932f3ec7cdbcd1a8ed683088ec50',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
);
