export function cameraView(value) {
  try {
    const url = new URL(value.trim());
    if (url.origin !== 'https://vdo.ninja' || url.username || url.password ||
        !url.searchParams.get('view')?.trim() || url.searchParams.has('push') ||
        url.searchParams.has('director')) return null;
    if (!url.searchParams.has('cleanoutput')) url.searchParams.set('cleanoutput', '');
    return url;
  } catch {
    return null;
  }
}
