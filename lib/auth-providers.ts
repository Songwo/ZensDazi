function readEnv(name: string) {
  return process.env[name]?.trim() ?? "";
}

export function isGitHubAuthEnabled() {
  return Boolean(readEnv("AUTH_GITHUB_ID") && readEnv("AUTH_GITHUB_SECRET"));
}

export function isLinuxDoAuthEnabled() {
  return Boolean(readEnv("AUTH_LINUX_DO_ISSUER") && readEnv("AUTH_LINUX_DO_ID") && readEnv("AUTH_LINUX_DO_SECRET"));
}

export function getPublicAuthProviderAvailability() {
  return {
    github: isGitHubAuthEnabled(),
    linuxdo: isLinuxDoAuthEnabled()
  };
}
