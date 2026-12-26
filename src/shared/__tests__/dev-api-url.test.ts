import { resolveDevApiUrl } from '@/shared/lib/env';

describe('dev API URL', () => {
  it('replaces a local alias with the bundler host', () => {
    expect(resolveDevApiUrl('http://10.0.2.2:4001', '10.20.0.70:8081')).toBe('http://10.20.0.70:4001');
  });

  it('keeps an explicit URL, a missing host and a tunnel host untouched', () => {
    expect(resolveDevApiUrl('https://api.example.test', '10.20.0.70:8081')).toBe('https://api.example.test');
    expect(resolveDevApiUrl('http://10.0.2.2:4001', undefined)).toBe('http://10.0.2.2:4001');
    expect(resolveDevApiUrl('http://localhost:4001', 'abc.exp.direct:80')).toBe('http://localhost:4001');
  });
});
