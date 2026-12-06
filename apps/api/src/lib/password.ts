import argon2 from "argon2";

// argon2id with the library defaults (64 MiB memory, 3 passes), per OWASP guidance.

export function hashPassword(password: string) {
  return argon2.hash(password, { type: argon2.argon2id });
}

export function verifyPassword(hash: string, password: string) {
  return argon2.verify(hash, password);
}
