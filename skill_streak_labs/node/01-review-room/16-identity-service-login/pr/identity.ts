/** The auth team's user record (identity-service v1 API). */
export interface IdentityUser {
  id: string; // UUID
  email: string;
  password_hash: string;
  status: 'active' | 'suspended' | 'pending_verification' | 'deleted';
  email_verified: boolean;
}

export class NotFoundError extends Error {
  constructor() {
    super('identity: user not found');
  }
}

export interface IdentityClient {
  lookupByEmail(email: string): Promise<IdentityUser>;
}

/** Calls identity-service over the internal network. */
export class HttpIdentityClient implements IdentityClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  async lookupByEmail(email: string): Promise<IdentityUser> {
    const res = await fetch(`${this.baseUrl}/v1/users?email=${encodeURIComponent(email)}`);
    if (res.status === 404) throw new NotFoundError();
    if (res.status !== 200) throw new Error(`identity: unexpected status ${res.status}`);
    return (await res.json()) as IdentityUser;
  }
}
