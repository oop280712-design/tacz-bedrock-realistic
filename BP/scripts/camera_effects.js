const ADS_FOV = 68;
const DEFAULT_FOV = 70;

export function applyRecoil(player, weapon, aiming, canted) {
  const rotation = player.getRotation();
  const strength = weapon.recoil * (aiming ? 0.55 : 1) * (canted ? 0.82 : 1);
  const yaw = rotation.y + (Math.random() * 2 - 1) * strength * 0.28;
  const pitch = Math.max(-89, Math.min(89, rotation.x - strength * (0.65 + Math.random() * 0.45)));
  player.setRotation({ x: pitch, y: yaw });
}

export function setAiming(player, aiming) {
  player.camera.setFov(aiming ? ADS_FOV : DEFAULT_FOV, {
    easeOptions: { easeTime: 0.18, easeType: "OutQuad" }
  });
}

export function resetCamera(player) {
  setAiming(player, false);
}
