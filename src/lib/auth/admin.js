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
  return Boolean(
    user?.id &&
    typeof user.email === 'string' &&
    user.email.length > 0 &&
    user.app_metadata?.provider === 'google' &&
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
