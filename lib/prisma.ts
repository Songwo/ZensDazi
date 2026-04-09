import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

const DATABASE_UNAVAILABLE_ERROR_CODES = new Set(["P1001", "P1002"]);

export function isDatabaseUnavailableError(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return true;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return DATABASE_UNAVAILABLE_ERROR_CODES.has(error.code);
  }

  if (error instanceof Error && "cause" in error) {
    return isDatabaseUnavailableError((error as { cause?: unknown }).cause);
  }

  return false;
}

export async function withDatabaseFallback<T>(
  operation: () => T | PromiseLike<T>,
  fallbackValue: T
) {
  try {
    return await operation();
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return fallbackValue;
    }

    throw error;
  }
}

export async function isDatabaseAvailable() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return false;
    }

    throw error;
  }
}
