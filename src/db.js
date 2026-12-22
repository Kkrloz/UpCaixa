const { PrismaClient } = require('@prisma/client');

const cache = globalThis;
if (!cache.__upcaixaPrisma) {
  cache.__upcaixaPrisma = new PrismaClient();
}

const prisma = cache.__upcaixaPrisma;

module.exports = prisma;
