// Asks DNS whether an email domain can receive mail (it has MX records, or at least an address record).
// It only says "no" when DNS clearly says the domain does not exist. Any timeout or DNS trouble lets the message through.
export async function domainCanReceiveMail(domain: string): Promise<boolean> {
  const resolve = (Deno as any).resolveDns;
  if (typeof resolve !== "function") return true;

  const has = async (type: string): Promise<boolean | null> => {
    try {
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000));
      const records = await Promise.race([resolve(domain, type), timeout]);
      return Array.isArray(records) && records.length > 0;
    } catch (e) {
      return e instanceof Deno.errors.NotFound ? false : null; // false = clearly missing, null = could not tell
    }
  };

  if ((await has("MX")) === true) return true;
  const a = await has("A");
  if (a === true) return true;
  return !(a === false && (await has("MX")) === false);
}
