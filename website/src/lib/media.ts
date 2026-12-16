const PUBLIC_IPFS_PREFIX = "https://ipfs.io/ipfs/";
const PINATA_IPFS_PREFIX = "https://gateway.pinata.cloud/ipfs/";

/** Display existing signed IPFS links through the gateway that permits cross-origin images. */
export function artworkUrl(uri: string) {
  return uri.startsWith(PUBLIC_IPFS_PREFIX)
    ? PINATA_IPFS_PREFIX + uri.slice(PUBLIC_IPFS_PREFIX.length)
    : uri;
}
