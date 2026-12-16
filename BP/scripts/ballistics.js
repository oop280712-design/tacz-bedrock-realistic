import { EntityDamageCause } from "@minecraft/server";

const HEADSHOT_MULTIPLIER = 1.75;
const MOVING_SPREAD = 0.035;
const HIPFIRE_SPREAD = 0.055;
const ADS_SPREAD = 0.008;
const CANTED_SPREAD = 0.022;

function normalize(vector) {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1;
  return { x: vector.x / length, y: vector.y / length, z: vector.z / length };
}

function spreadDirection(direction, spread) {
  return normalize({
    x: direction.x + (Math.random() * 2 - 1) * spread,
    y: direction.y + (Math.random() * 2 - 1) * spread,
    z: direction.z + (Math.random() * 2 - 1) * spread
  });
}

function isHeadshot(entity, point) {
  const head = entity.getHeadLocation();
  return point.y >= head.y - 0.32;
}

function impactParticle(dimension, blockHit, entityHit, point) {
  const location = blockHit
    ? {
        x: blockHit.block.location.x + 0.5,
        y: blockHit.block.location.y + 0.5,
        z: blockHit.block.location.z + 0.5
      }
    : entityHit
      ? point
      : undefined;
  if (!location) return;
  dimension.spawnParticle("tacz:bullet_impact", location);
}

export function fireBullet(player, weapon, { aiming = false, canted = false } = {}) {
  const dimension = player.dimension;
  const origin = player.getHeadLocation();
  const view = player.getViewDirection();
  const velocity = player.getVelocity();
  const moving = player.isSprinting || Math.hypot(velocity.x, velocity.z) > 0.025;
  const spread = canted
    ? CANTED_SPREAD
    : aiming
      ? ADS_SPREAD
      : HIPFIRE_SPREAD + (moving ? MOVING_SPREAD : 0);
  const direction = spreadDirection(view, spread);
  dimension.spawnParticle("tacz:muzzle_flash", origin);
  dimension.spawnParticle("tacz:shell_casing", {
    x: player.location.x + 0.35,
    y: player.location.y + 1.1,
    z: player.location.z + 0.2
  });
  const entities = dimension.getEntitiesFromRay(origin, direction, { maxDistance: weapon.range });
  const entityHit = entities.find((hit) => hit.entity.id !== player.id);
  const blockHit = dimension.getBlockFromRay(origin, direction, {
    maxDistance: weapon.range,
    includeLiquidBlocks: false,
    includePassableBlocks: false
  });
  const entityDistance = entityHit?.distance ?? Number.POSITIVE_INFINITY;
  const blockDistance = blockHit?.distance ?? Number.POSITIVE_INFINITY;
  const impactDistance = Math.min(entityDistance, blockDistance);
  const point = {
    x: origin.x + direction.x * impactDistance,
    y: origin.y + direction.y * impactDistance,
    z: origin.z + direction.z * impactDistance
  };

  if (entityHit && entityDistance < blockDistance) {
    const target = entityHit.entity;
    const damage = weapon.damage
      * (1 + weapon.penetration * 0.15)
      * (isHeadshot(target, point) ? HEADSHOT_MULTIPLIER : 1)
      * Math.max(0.35, 1 - entityDistance / (weapon.range * 1.4));
    target.applyDamage(damage, {
      cause: EntityDamageCause.projectile,
      damagingEntity: player
    });
    target.applyImpulse({
      x: direction.x * 0.28,
      y: Math.max(0.04, direction.y * 0.28),
      z: direction.z * 0.28
    });
  }

  impactParticle(dimension, blockHit && blockDistance <= entityDistance ? blockHit : undefined, entityHit, point);
  player.playSound("tacz:weapon.fire", { volume: 0.85, pitch: 0.96 + Math.random() * 0.08 });
  return { hitEntity: Boolean(entityHit && entityDistance < blockDistance), direction };
}
