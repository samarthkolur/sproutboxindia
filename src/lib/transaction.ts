// Options for interactive prisma.$transaction calls.
//
// The database is hosted remotely (Prisma Postgres), so every query inside a
// transaction is a network round trip from the serverless function. Prisma's
// default 5s timeout closed the allocation transaction mid-way ("Transaction
// not found ... old closed transaction") once a plan went to several growers.
export const TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 } as const;
