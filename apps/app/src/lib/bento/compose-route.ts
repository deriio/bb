interface LocationLike {
  pathname: string;
  search: string;
  state?: unknown;
}

export function isBentoComposeLocation(location: LocationLike): boolean {
  const searchParams = new URLSearchParams(location.search);
  if (searchParams.get("compose") === "1") {
    return true;
  }
  if (
    typeof location.state === "object" &&
    location.state !== null &&
    "bentoComposeOpen" in location.state &&
    (location.state as { bentoComposeOpen?: unknown }).bentoComposeOpen === true
  ) {
    return true;
  }
  return false;
}
