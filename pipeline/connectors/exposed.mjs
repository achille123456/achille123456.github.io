/**
 * Shodan InternetDB: what the command servers already listed here show to the whole Internet: open ports, software, flaws
 * deduced from versions. Only those servers are asked about, never the machines of victims. The service answers slowly on
 * purpose: a few addresses at each collection, each one again after a week, which is how often Shodan updates it.
 */
import { text } from '../clean.mjs';

const HOME = 'https://internetdb.shodan.io/',
  WEEK = 7 * 864e5,
  AT_ONCE = 20,
  IPV4 = /^(\d{1,3}\.){3}\d{1,3}$/;
const plain = (l) => (Array.isArray(l) ? l.slice(0, 5000) : []);
/** What is kept of one answer. Everything in it was chosen by the owner of the server: nothing is taken as it comes. */
export function shown(j, ip) {
  if (j?.ip !== ip) throw new Error('answer about another address');
  const some = (l, ok, n) => [...new Set(plain(l).map((x) => text(x, 120).toLowerCase()))].filter(ok).slice(0, n);
  return {
    ports: [...new Set(plain(j.ports))].filter((p) => Number.isInteger(p) && p > 0 && p < 65536).slice(0, 200),
    soft: some(j.cpes, (x) => /^cpe:(\/|2\.3:)[aoh](:[\w.~%+*\\-]+)+$/.test(x), 40),
    // The name of a machine can be that of a hacked company. Those of Algeria are not kept, like everywhere on this site.
    names: some(j.hostnames, (x) => /^[a-z\d_-]+(\.[a-z\d_-]+)+$/.test(x) && !x.endsWith('.dz'), 10),
    tags: some(j.tags, (x) => /^[a-z][a-z\d -]{1,30}$/.test(x), 15),
    flaws: some(j.vulns, (x) => /^cve-\d{4}-\d{4,7}$/.test(x), 300).map((x) => x.toUpperCase()),
  };
}
export const internetdb = {
  id: 'shodan',
  name: 'Shodan InternetDB',
  kind: 'exposure',
  home: 'https://internetdb.shodan.io/',
  licence: 'free for non-commercial use, attribution required',
  every: 10,
  hosts: ['internetdb.shodan.io'],
  async run({ get, now, state, wait }) {
    const seen = state.servers?.seen ?? {},
      old = state.shodan?.data?.by ?? {},
      ips = Object.keys(seen).filter((v) => seen[v][0] === 'ip' && !seen[v][5] && IPV4.test(v)),
      by = Object.fromEntries(ips.filter((v) => old[v]).map((v) => [v, old[v]])),
      due = ips.filter((v) => !by[v] || now - by[v].at > WEEK).sort((a, b) => (by[a]?.at ?? 0) - (by[b]?.at ?? 0));
    let read = 0,
      fault = null;
    for (const v of due.slice(0, AT_ONCE)) {
      if (read) await wait(3500);
      try {
        by[v] = { at: now, ...shown(await get(HOME + v, { max: 1e6, ms: 10e3 }), v) };
      } catch (e) {
        // "Not known" is an answer. Anything else, "too fast" first of all, ends the round: the rest waits for the next.
        if (e.message !== 'HTTP 404') {
          fault = e;
          break;
        }
        by[v] = { at: now, none: 1 };
      }
      read++;
    }
    if (fault && !read) throw fault;
    return { data: { by, all: ips.length }, n: Object.keys(by).length };
  },
};
