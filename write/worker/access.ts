import { createRemoteJWKSet, jwtVerify } from 'jose'
import { HttpError } from './http'

export interface AccessEnv {
  // The Zero Trust team’s address, such as https://<team>.cloudflareaccess.com
  ACCESS_TEAM?: string
  // The Access application’s audience tag
  ACCESS_AUD?: string
  // Your address, as Access has it from GitHub. A secret, set with wrangler
  // secret put, so it stays out of the repository
  ACCESS_EMAIL?: string
}

let keys: { team: string; set: ReturnType<typeof createRemoteJWKSet> }

// Access stops anyone else before a request gets here. The Worker checks the
// token Access adds as well, so a request that found a way round it gets
// nowhere either
export async function verifyAccess(request: Request, env: AccessEnv) {
  const team = env.ACCESS_TEAM?.replace(/\/+$/, '')
  const owner = env.ACCESS_EMAIL?.trim().toLowerCase()
  if (!team || !env.ACCESS_AUD) {
    throw new HttpError(
      503,
      'Cloudflare Access isn’t set up for this app yet, so it won’t answer'
    )
  }
  if (!owner) {
    throw new HttpError(503, 'The ACCESS_EMAIL secret isn’t set')
  }
  const token = request.headers.get('Cf-Access-Jwt-Assertion')
  if (!token) throw new HttpError(401, 'Sign in through Cloudflare Access')
  if (keys?.team !== team) {
    keys = {
      team,
      set: createRemoteJWKSet(new URL(`${team}/cdn-cgi/access/certs`)),
    }
  }
  let email: unknown
  try {
    const { payload } = await jwtVerify(token, keys.set, {
      issuer: team,
      audience: env.ACCESS_AUD,
    })
    email = payload.email
  } catch {
    throw new HttpError(403, 'Cloudflare Access didn’t vouch for this request')
  }
  // Access lets in whoever its policy allows. The Worker answers only you, so
  // a policy set too wide still lets no one else write
  if (typeof email !== 'string' || email.toLowerCase() !== owner) {
    throw new HttpError(403, 'This app only answers its owner')
  }
}
