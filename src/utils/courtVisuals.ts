import type { Court, SurfaceType, VenueProfile } from '../types';

export const HERO_ARENA_IMAGE = './images/futsal-hero.jpg';
export const DEFAULT_VENUE_LOGO = './images/logo-futsalkita.svg';

export function getCourtSurfaceImage(surface: SurfaceType): string {
  if (surface === 'Rumput Sintetis') {
    return './images/court-turf.jpg';
  }
  return './images/court-vinyl.jpg';
}

export function getCourtImage(courtOrSurface: Pick<Court, 'surface' | 'imageDataUrl'> | SurfaceType): string {
  if (typeof courtOrSurface === 'string') {
    return getCourtSurfaceImage(courtOrSurface);
  }
  if (courtOrSurface.imageDataUrl && courtOrSurface.imageDataUrl.trim()) {
    return courtOrSurface.imageDataUrl;
  }
  return getCourtSurfaceImage(courtOrSurface.surface);
}

export function getHeroImage(venue?: Pick<VenueProfile, 'heroImageDataUrl'>): string {
  if (venue?.heroImageDataUrl && venue.heroImageDataUrl.trim()) {
    return venue.heroImageDataUrl;
  }
  return HERO_ARENA_IMAGE;
}

export function getVenueLogo(logoDataUrl?: string): string {
  return logoDataUrl && logoDataUrl.trim() ? logoDataUrl : DEFAULT_VENUE_LOGO;
}
