export function isVisibleTrackPublication(publication, kind) {
  return Boolean(
    publication &&
      !publication.isMuted &&
      publication.track?.kind === kind,
  );
}
