import "server-only";
const attempts = new Map<string, { count:number; until:number }>();
// Per-process defense in depth; provider Auth limits also apply to reauthentication.
export function limitSettings(userId:string, operation:string, maximum:number) {
  const now = Date.now();
  for (const [key,value] of attempts) if (value.until <= now) attempts.delete(key);
  const key = `${userId}:${operation}`;
  const current = attempts.get(key) ?? { count:0,until:now + 60_000 };
  if (current.count >= maximum) throw new Error("Too many attempts. Please wait a minute and retry.");
  current.count++;
  attempts.set(key,current);
}
