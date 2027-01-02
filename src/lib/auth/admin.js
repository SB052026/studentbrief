import 'server-only'

export function isAdminEmail(user) {
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  return Boolean(
    configuredEmail &&
    typeof user?.email === 'string' &&
    user.email.trim().toLowerCase() === configuredEmail
  )
}

export function isAdminIdentity(user) {
  return Boolean(isAdminEmail(user) || user?.app_metadata?.role === 'admin')
}

export function isAdminUser(user) {
  return Boolean(
    isAdminEmail(user) &&
    user.email_confirmed_at &&
    user.app_metadata?.provider === 'google'
  )
}

export function isGoogleStudentIdentity(user) {
  const providers = [
    user?.app_metadata?.provider,
    ...(Array.isArray(user?.app_metadata?.providers) ? user.app_metadata.providers : []),
    ...(Array.isArray(user?.identities) ? user.identities.map(identity => identity?.provider) : []),
  ]
  return Boolean(
    user?.id &&
    typeof user.email === 'string' &&
    user.email.trim().length > 0 &&
    providers.includes('google') &&
    !isAdminIdentity(user)
  )
}

export function isVerifiedStudentIdentity(user) {
  return Boolean(
    user?.id &&
    typeof user.email === 'string' &&
    user.email.length > 0 &&
    (user.email_confirmed_at || user.confirmed_at) &&
    !isAdminIdentity(user)
  )
}
