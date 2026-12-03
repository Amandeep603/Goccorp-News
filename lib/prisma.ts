import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
}

const cachedPrisma = globalForPrisma.prisma;
const hasContactEnquiryDelegate =
  Boolean(cachedPrisma) &&
  typeof (cachedPrisma as unknown as { contactEnquiry?: { findMany?: unknown } })
    .contactEnquiry?.findMany === "function";

export const prisma =
  cachedPrisma && hasContactEnquiryDelegate ? cachedPrisma : createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
