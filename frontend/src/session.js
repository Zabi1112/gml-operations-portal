export function handleUnauthorized(status, authorization, storage = localStorage, location = window.location) {
  if (status !== 401) return;
  const token = storage.getItem("token");
  // A delayed response from an earlier login must not end a new session.
  if (!token || authorization !== "Bearer " + token) return;
  for (const key of ["token", "user", "selectedBranch", "branchId"]) storage.removeItem(key);
  if (!/^\/(agreement|partner-agreement|interview)\//.test(location.pathname) &&
      !["/login", "/load-options"].includes(location.pathname)) {
    location.replace("/login");
  }
}

export async function portalFetch(url, options) {
  const response = await fetch(url, options);
  handleUnauthorized(response.status, new Headers(options.headers).get("authorization"));
  return response;
}
