import { ItemStack } from "@minecraft/server";

export const WEAPONS = {
  "tacz:m4a1": {
    name: "M4A1",
    caliber: "5.56x45mm",
    ammoId: "tacz:ammo_556",
    magazine: 30,
    damage: 8,
    range: 110,
    interval: 2,
    reloadTicks: 48,
    emptyReloadTicks: 68,
    penetration: 0.55,
    recoil: 1.15,
    modes: ["AUTO", "SEMI", "BURST"]
  },
  "tacz:glock19": {
    name: "Glock 19",
    caliber: "9x19mm",
    ammoId: "tacz:ammo_9mm",
    magazine: 15,
    damage: 6,
    range: 70,
    interval: 5,
    reloadTicks: 42,
    emptyReloadTicks: 58,
    penetration: 0.2,
    recoil: 0.75,
    modes: ["SEMI", "BURST"]
  }
};

const PROP = {
  ammo: "tacz:mag_ammo",
  chambered: "tacz:chambered",
  mode: "tacz:fire_mode",
  attachments: "tacz:attachments"
};

export function getWeapon(item) {
  return item ? WEAPONS[item.typeId] : undefined;
}

export function getHeldWeapon(player) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  if (!inventory) return undefined;
  const slot = player.selectedSlotIndex;
  const item = inventory.getItem(slot);
  const weapon = getWeapon(item);
  return weapon ? { inventory, slot, item, weapon } : undefined;
}

export function readState(item, weapon) {
  const rawAmmo = item.getDynamicProperty(PROP.ammo);
  const ammo = typeof rawAmmo === "number" ? rawAmmo : weapon.magazine;
  const rawMode = item.getDynamicProperty(PROP.mode);
  const mode = typeof rawMode === "string" && weapon.modes.includes(rawMode)
    ? rawMode
    : weapon.modes[0];
  return {
    ammo: Math.max(0, Math.min(weapon.magazine, ammo)),
    chambered: item.getDynamicProperty(PROP.chambered) !== false,
    mode,
    attachments: item.getDynamicProperty(PROP.attachments) ?? "none"
  };
}

export function writeState(item, weapon, state) {
  item.setDynamicProperty(PROP.ammo, Math.max(0, Math.min(weapon.magazine, state.ammo)));
  item.setDynamicProperty(PROP.chambered, Boolean(state.chambered));
  item.setDynamicProperty(PROP.mode, state.mode);
  item.setDynamicProperty(PROP.attachments, String(state.attachments));
}

export function persistHeld(player, held) {
  held.inventory.setItem(held.slot, held.item);
}

export function cycleMode(item, weapon, state) {
  const index = weapon.modes.indexOf(state.mode);
  state.mode = weapon.modes[(index + 1) % weapon.modes.length];
  writeState(item, weapon, state);
}

export function updateLore(item, weapon, state) {
  item.setLore([
    `${state.ammo}/${weapon.magazine} + ${state.chambered ? "1 chambered" : "no chambered round"}`,
    `${weapon.caliber} | ${state.mode}`,
    `Attachments: ${state.attachments}`
  ]);
}

export function giveAmmoToInventory(player, ammoId, amount) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  if (!inventory) return 0;
  let remaining = amount;
  for (let slot = 0; slot < inventory.size && remaining > 0; slot++) {
    const stack = inventory.getItem(slot);
    if (stack?.typeId !== ammoId || stack.amount >= stack.maxAmount) continue;
    const inserted = Math.min(remaining, stack.maxAmount - stack.amount);
    stack.amount += inserted;
    inventory.setItem(slot, stack);
    remaining -= inserted;
  }
  for (let slot = 0; slot < inventory.size && remaining > 0; slot++) {
    if (inventory.getItem(slot)) continue;
    const inserted = Math.min(remaining, 64);
    inventory.setItem(slot, new ItemStack(ammoId, inserted));
    remaining -= inserted;
  }
  return amount - remaining;
}

export function takeAmmo(player, ammoId, amount) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  if (!inventory) return 0;
  let remaining = amount;
  for (let slot = 0; slot < inventory.size && remaining > 0; slot++) {
    const stack = inventory.getItem(slot);
    if (stack?.typeId !== ammoId) continue;
    const consumed = Math.min(remaining, stack.amount);
    stack.amount -= consumed;
    if (stack.amount === 0) inventory.setItem(slot, undefined);
    else inventory.setItem(slot, stack);
    remaining -= consumed;
  }
  return amount - remaining;
}

export function getAmmoCount(player, ammoId) {
  const inventory = player.getComponent("minecraft:inventory")?.container;
  if (!inventory) return 0;
  let total = 0;
  for (let slot = 0; slot < inventory.size; slot++) {
    const stack = inventory.getItem(slot);
    if (stack?.typeId === ammoId) total += stack.amount;
  }
  return total;
}
