import { MemoryDomainSource } from './validate.ts';

// Roughly the size of the public disposable-domain lists (~50k entries).
export function disposableDomains(n = 50_000): MemoryDomainSource {
  const domains = ['mailinator.com', 'guerrillamail.com'];
  for (let i = 0; domains.length < n; i++) domains.push(`tmp-${i.toString(36)}-mail.example`);
  return new MemoryDomainSource(domains);
}

export function validPayload(): Record<string, string> {
  return {
    email: 'ada@example.com',
    phone: '+447700900123',
    postcode: 'SW1A 1AA',
    country: 'GB',
    name: 'Ada Lovelace',
  };
}
