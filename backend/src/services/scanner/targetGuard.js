import dns from 'node:dns';
import net from 'node:net';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * SSRF protection: blocks scans (and redirects) that resolve to loopback,
 * private, link-local, CGNAT, multicast or otherwise reserved address space.
 */
const blockList = new net.BlockList();

[
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
].forEach(([address, prefix]) => blockList.addSubnet(address, prefix, 'ipv4'));

[
  ['::', 128],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['2001:db8::', 32],
].forEach(([address, prefix]) => blockList.addSubnet(address, prefix, 'ipv6'));

export const isPrivateAddress = (address) => {
  const family = net.isIP(address);
  if (family === 0) return true; // not an IP: treat as unsafe
  if (family === 6) {
    const mapped = address.toLowerCase().match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return blockList.check(mapped[1], 'ipv4');
    return blockList.check(address, 'ipv6');
  }
  return blockList.check(address, 'ipv4');
};

const allowPrivate = () => env.ALLOW_PRIVATE_TARGETS;

const blockedError = (host) =>
  ApiError.badRequest(`Target "${host}" resolves to a private or reserved network address and cannot be scanned`);

/** Validates a hostname (or IP literal) before any network activity happens. */
export const assertPublicHost = async (hostname) => {
  const host = hostname.replace(/^\[|\]$/g, '');
  if (allowPrivate()) return;

  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw blockedError(host);
  }

  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw blockedError(host);
    return;
  }

  let records;
  try {
    records = await dns.promises.lookup(host, { all: true, verbatim: true });
  } catch {
    throw ApiError.badRequest(`Unable to resolve host "${host}"`);
  }
  if (records.length === 0 || records.some((r) => isPrivateAddress(r.address))) throw blockedError(host);
};

/**
 * A `lookup` implementation for http/https/tls/net that re-validates every
 * resolved address at connection time. This prevents DNS-rebinding attacks
 * where a hostname resolves to a public IP during validation and a private IP
 * during the actual connection.
 */
export const guardedLookup = (hostname, options, callback) => {
  const opts = typeof options === 'function' ? {} : options;
  const cb = typeof options === 'function' ? options : callback;

  dns.lookup(hostname, { ...opts, all: true }, (err, addresses) => {
    if (err) return cb(err);
    const list = Array.isArray(addresses) ? addresses : [{ address: addresses, family: opts.family || 4 }];
    if (!allowPrivate() && list.some((a) => isPrivateAddress(a.address))) {
      return cb(Object.assign(new Error(`Blocked connection to private address for ${hostname}`), { code: 'EBLOCKED' }));
    }
    if (opts.all) return cb(null, list);
    return cb(null, list[0].address, list[0].family);
  });
};
