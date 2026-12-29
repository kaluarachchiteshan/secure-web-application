import { describe, expect, it } from 'vitest';
import { assertPublicHost, isPrivateAddress } from '../../src/services/scanner/targetGuard.js';

describe('SSRF target guard', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.16.5.4', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1'])(
    'blocks private address %s',
    (ip) => expect(isPrivateAddress(ip)).toBe(true)
  );

  it.each(['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700:4700::1111'])('allows public address %s', (ip) =>
    expect(isPrivateAddress(ip)).toBe(false)
  );

  it('rejects localhost and private literals before any network access', async () => {
    await expect(assertPublicHost('localhost')).rejects.toMatchObject({ statusCode: 400 });
    await expect(assertPublicHost('127.0.0.1')).rejects.toMatchObject({ statusCode: 400 });
    await expect(assertPublicHost('[::1]')).rejects.toMatchObject({ statusCode: 400 });
    await expect(assertPublicHost('metadata.internal')).rejects.toMatchObject({ statusCode: 400 });
  });
});
