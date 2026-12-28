// Decides which addresses this program may open. Everything that comes from a visitor, a post or a page passes here.
import dns from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import os from 'node:os';

export class PolicyError extends Error {
  constructor(code, message) { super(message); this.name = 'PolicyError'; this.code = code; }
}

const LONGEST = 2048;
const PRIVATE_NAME = /(^|\.)(localhost|local|localdomain|internal|intranet|private|lan|corp|home|arpa|test|invalid|onion)$/;

const reserved4 = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24],
  ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) reserved4.addSubnet(net, bits, 'ipv4');

// Version 6 has too many special ranges to list safely, so only ordinary public addresses pass, minus tunnels that can hide a private one.
const global6 = new BlockList(), tunnels6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) tunnels6.addSubnet(net, bits, 'ipv6');

export function isPublicAddress(address) {
  const family = isIP(address);
  if (family === 4) return !reserved4.check(address, 'ipv4');
  if (family === 6) return global6.check(address, 'ipv6') && !tunnels6.check(address, 'ipv6');
  return false;
}

/** The address as a URL object, or a PolicyError that says what is wrong with it. Does not touch the network. */
export function checkUrl(input) {
  const text = String(input ?? '').trim();
  if (!text) throw new PolicyError('empty', 'There is no address.');
  if (text.length > LONGEST) throw new PolicyError('too_long', 'That address is too long.');
  if (/[\u0000-\u0020\u007f]/.test(text)) throw new PolicyError('characters', 'That address contains characters that do not belong in one.');
  let url;
  try { url = new URL(text); } catch { throw new PolicyError('not_an_address', 'That is not a web address.'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new PolicyError('scheme', 'Only http and https addresses can be opened.');
  if (url.username || url.password) throw new PolicyError('credentials', 'Addresses with a name or password in them are not opened.');
  if (url.port && url.port !== '80' && url.port !== '443') throw new PolicyError('port', 'Only the usual web ports are opened.');
  const host = url.hostname.toLowerCase().replace(/\.+$/, '');
  if (isIP(host.replace(/^\[|\]$/g, ''))) throw new PolicyError('ip', 'Addresses made of numbers are not opened.');
  if (!host.includes('.') || PRIVATE_NAME.test(host)) throw new PolicyError('private', 'That address is on a private network.');
  url.hostname = host;
  return url;
}

const HOME = 56; // bits
/** The networks this computer is part of. With version 6 the neighbours at home have public addresses, and so has this computer. A provider
 *  usually hands a home not one net but a /56 or more, and the box makes several of it: one for guests, one for cameras and lamps. This
 *  computer sees only its own /64, so the /56 around it counts as home. */
function ownNetworks(interfaces) {
  const own = new BlockList();
  for (const { address, cidr, family, internal } of Object.values(interfaces).flat()) {
    if (internal) continue;
    const six = family === 'IPv6', bits = Number(String(cidr).split('/')[1]);
    const isTunnel = bits < (six ? 48 : 16); // it may claim half the internet, so only its own address counts
    if (six) own.addSubnet(address, isTunnel ? 128 : Math.min(bits, HOME), 'ipv6');
    else own.addSubnet(address, isTunnel ? 32 : bits, 'ipv4');
  }
  return own;
}

const AT_ONCE = 3;
/** Node looks names up on four threads and reads its files on the same four. Without a network a look-up can take half a minute, so one
 *  of them stays free, and the same name is asked for once. */
export function createLookUp(ask = (host) => dns.lookup(host, { all: true, verbatim: true })) {
  const running = new Map(), waiting = [];
  let busy = 0;
  async function inTurn(host) {
    if (busy < AT_ONCE) busy += 1; else await new Promise((go) => { waiting.push(go); });
    try { return await ask(host); } finally {
      const next = waiting.shift();
      if (next) next(); else busy -= 1;
    }
  }
  return (host) => {
    if (!running.has(host)) running.set(host, inTurn(host).finally(() => running.delete(host)));
    return running.get(host);
  };
}
const lookUp = createLookUp();

const KEEP = 60_000;
const known = new Map();
const EVER = 'example.com'; // a name that leads somewhere as long as any name does

/** Looks a host up and returns one public address. Connect to exactly this address: a second lookup could answer differently. */
export async function resolvePublic(host, { lookup = lookUp, now = Date.now, interfaces = os.networkInterfaces } = {}) {
  const before = known.get(host);
  if (before && before.until > now()) return before.found;
  let answers;
  try { answers = await lookup(host); } catch {
    if (await lookup(EVER).then(() => true, () => false)) throw new PolicyError('unknown_host', `No site called ${host} can be found.`);
    throw new PolicyError('offline', 'This computer does not seem to be connected to the internet.');
  }
  const own = ownNetworks(interfaces()), open = answers.filter((a) => isPublicAddress(a.address) && !own.check(a.address, a.family === 6 ? 'ipv6' : 'ipv4'));
  if (!open.length) throw new PolicyError('private', 'That address leads to a private network.');
  const found = open.find((a) => a.family === 4) || open[0];
  if (known.size > 2000) known.clear();
  known.set(host, { found, until: now() + KEEP });
  return found;
}
