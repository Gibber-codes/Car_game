# Debug Visualizations

This project includes a lightweight debug panel (press F1 to toggle) with real-time telemetry.

## Wheel slip monitor

In the debug panel, the "Wheel grip" canvas now shows per-wheel slip data:

- κ (kappa): Longitudinal slip ratio
- α (alpha): Slip angle in degrees

Both values update every frame for each wheel (FL, FR, RL, RR).

Threshold highlighting:
- |κ| > 0.30 (30% slip)
- |α| > 12°

When a threshold is exceeded, the wheel ring is outlined in red and the corresponding text is colored red. This helps quickly spot unrealistic slip behavior while tuning.

No additional setup is required—just open `index.html`, ensure the debug panel is visible, and drive.

## Tire slip math (core)

- Wheel contact velocities now include yaw-rate contributions at each wheel center: Vx = v_long - yaw*y, Vy = v_lat + yaw*x (chassis frame), with x forward and y to the right.
- Per-wheel velocities are rotated into the tire frame by the steering angle before computing slip.
- Slip ratio formula: κ = (R·ω − Vx_tire) / max(|Vx_tire|, 1.0)
- Slip angle: α = atan2(Vy_tire, max(|Vx_tire|, 1.0))
- Forces are computed in the tire frame and rotated back to the chassis frame for integration.
