// Axle/track-based load transfer (simple, stable)
export function computeLoads(cfg, state){
  const { mass, g, wheelbase, trackWidth, cgHeight, frontWeightDist } = cfg;
  const { ax, ay } = state; // body accel in chassis frame
  const Fz_total = mass * g;
  const FzF0 = Fz_total * frontWeightDist;
  const FzR0 = Fz_total * (1 - frontWeightDist);

  const dF_long = (mass * ax * cgHeight) / wheelbase; // forward accel -> rear load
  const dF_lat = (mass * ay * cgHeight) / trackWidth; // left positive ay loads right wheels

  // Distribute laterally 50/50 per axle with sign on left/right; caller applies per wheel sign
  const FzF = Math.max(0, FzF0 - dF_long);
  const FzR = Math.max(0, FzR0 + dF_long);

  const halfLat = dF_lat * 0.5;
  return { FzF, FzR, halfLat };
}
