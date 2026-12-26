export function buildStreetViewUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
}

export function getStreetViewLabels(lang: 'sr' | 'en'): {
  label: string;
  tooltip: string;
} {
  if (lang === 'en') {
    return {
      label: 'Open Street View',
      tooltip: 'Opens external Google Street View at this location',
    };
  }
  return {
    label: 'Otvori Street View',
    tooltip: 'Otvara spoljni Google Street View na ovoj lokaciji',
  };
}
