import { WorkerRecord } from '../types/ops';

export interface SpatialHub {
  id: string;
  centerLat: number;
  centerLng: number;
  workers: WorkerRecord[];
  activeCount: number;
  inactiveCount: number;
}

export interface SpiderfiedWorker {
  worker: WorkerRecord;
  displayLat: number;
  displayLng: number;
  originLat: number;
  originLng: number;
  isSpiderfied: boolean;
  hubId: string;
}

export interface SpatialLayoutResult {
  singles: SpiderfiedWorker[];
  hubs: SpatialHub[];
  spiderfied: SpiderfiedWorker[];
}

export function computeRadialSpiderfyLayout(
  workers: WorkerRecord[],
  zoom: number,
  expandedHubId: string | null = null
): SpatialLayoutResult {
  const located = workers.filter(
    (w): w is WorkerRecord & { lat: number; lng: number } =>
      w.lat !== null && w.lng !== null && Number.isFinite(w.lat) && Number.isFinite(w.lng)
  );

  // Clustering threshold in degrees based on zoom level
  const clusterRadiusDeg = Math.max(0.00025, 0.08 / Math.pow(2, Math.max(4, zoom - 8)));

  const clusters: Array<{
    sumLat: number;
    sumLng: number;
    workers: Array<WorkerRecord & { lat: number; lng: number }>;
  }> = [];

  for (const w of located) {
    let matched = false;
    for (const c of clusters) {
      const avgLat = c.sumLat / c.workers.length;
      const avgLng = c.sumLng / c.workers.length;
      const dist = Math.hypot(w.lat - avgLat, w.lng - avgLng);
      if (dist <= clusterRadiusDeg) {
        c.workers.push(w);
        c.sumLat += w.lat;
        c.sumLng += w.lng;
        matched = true;
        break;
      }
    }
    if (!matched) {
      clusters.push({ sumLat: w.lat, sumLng: w.lng, workers: [w] });
    }
  }

  const singles: SpiderfiedWorker[] = [];
  const hubs: SpatialHub[] = [];
  const spiderfied: SpiderfiedWorker[] = [];

  for (const c of clusters) {
    const centerLat = c.sumLat / c.workers.length;
    const centerLng = c.sumLng / c.workers.length;
    // Sort active workers first, then by name
    const sorted = [...c.workers].sort((a, b) => {
      if (a.isActive && !b.isActive) return -1;
      if (!a.isActive && b.isActive) return 1;
      return a.name.localeCompare(b.name);
    });
    const hubId = `hub_${sorted.map((w) => w.id).slice(0, 3).join('_')}_${sorted.length}`;

    if (sorted.length === 1) {
      const w = sorted[0];
      singles.push({
        worker: w,
        displayLat: w.lat,
        displayLng: w.lng,
        originLat: w.lat,
        originLng: w.lng,
        isSpiderfied: false,
        hubId,
      });
      continue;
    }

    const activeCount = sorted.filter((w) => w.isActive).length;
    const inactiveCount = sorted.length - activeCount;

    hubs.push({
      id: hubId,
      centerLat,
      centerLng,
      workers: sorted,
      activeCount,
      inactiveCount,
    });

    // Auto-expand ALL clusters by default (or if specifically expanded)
    // so every worker is always visible around the center hub
    const count = sorted.length;
    const cosLat = Math.max(0.25, Math.cos((centerLat * Math.PI) / 180));

    sorted.forEach((w, idx) => {
      let ringRadiusDeg = Math.max(0.0022, clusterRadiusDeg * 4.2);
      let angle = (2 * Math.PI * idx) / count - Math.PI / 2;

      // When more than 6 workers share the same coordinates, distribute in two concentric rings
      if (count > 6) {
        const isOuter = idx % 2 === 1;
        ringRadiusDeg = isOuter
          ? Math.max(0.0038, clusterRadiusDeg * 7.2)
          : Math.max(0.0022, clusterRadiusDeg * 4.2);
        const ringStep = Math.ceil(count / 2);
        const ringIdx = Math.floor(idx / 2);
        angle = (2 * Math.PI * ringIdx) / ringStep - Math.PI / 2 + (isOuter ? Math.PI / ringStep : 0);
      }

      const dLat = ringRadiusDeg * Math.sin(angle);
      const dLng = (ringRadiusDeg * Math.cos(angle)) / cosLat;

      spiderfied.push({
        worker: w,
        displayLat: centerLat + dLat,
        displayLng: centerLng + dLng,
        originLat: centerLat,
        originLng: centerLng,
        isSpiderfied: true,
        hubId,
      });
    });
  }

  return { singles, hubs, spiderfied };
}
