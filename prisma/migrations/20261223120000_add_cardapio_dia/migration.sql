-- CreateTable
CREATE TABLE "CardapioDia" (
    "id" SERIAL NOT NULL,
    "data" DATE NOT NULL,
    "carnes" TEXT[],
    "acompanhamentos" TEXT[],
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CardapioDia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CardapioDia_data_key" ON "CardapioDia"("data");
