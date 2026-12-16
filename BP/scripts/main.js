import { system, world } from "@minecraft/server";
import { applyRecoil, resetCamera, setAiming } from "./camera_effects.js";
import { fireBullet } from "./ballistics.js";
import {
  cycleMode,
  getAmmoCount,
  getHeldWeapon,
  readState,
  takeAmmo,
  updateLore,
  writeState
} from "./weapon_state.js";

const fireTimers = new Map();
const reloads = new Map();
const aimStates = new Map();
const burstRemaining = new Map();

function showAmmo(player, held, state) {
  player.onScreenDisplay.setActionBar(
    `${held.weapon.name} | ${state.ammo}/${held.weapon.magazine} +${state.chambered ? 1 : 0} chambered | ${held.weapon.caliber} | ${state.mode}`
  );
}

function saveAndDisplay(player, held, state) {
  writeState(held.item, held.weapon, state);
  updateLore(held.item, held.weapon, state);
  held.inventory.setItem(held.slot, held.item);
  showAmmo(player, held, state);
}

function consumeRound(player, held, state) {
  if (!state.chambered) {
    player.playSound("tacz:weapon.dry_fire");
    player.onScreenDisplay.setActionBar("Click — magazine empty. Use !tacz reload");
    return false;
  }
  fireBullet(player, held.weapon, {
    aiming: aimStates.get(player.id) ?? false,
    canted: player.isSneaking
  });
  state.chambered = state.ammo > 0;
  if (state.ammo > 0) state.ammo--;
  saveAndDisplay(player, held, state);
  applyRecoil(player, held.weapon, aimStates.get(player.id) ?? false, player.isSneaking);
  return true;
}

function startReload(player) {
  const held = getHeldWeapon(player);
  if (!held || reloads.has(player.id)) return;
  const state = readState(held.item, held.weapon);
  const reserve = getAmmoCount(player, held.weapon.ammoId);
  if (reserve === 0 || (state.ammo >= held.weapon.magazine && state.chambered)) {
    player.onScreenDisplay.setActionBar(reserve === 0 ? "No reserve ammunition" : "Magazine already full");
    return;
  }
  const empty = !state.chambered;
  player.playSound("tacz:reload.mag_out");
  player.onScreenDisplay.setActionBar(empty ? "Empty reload — changing magazine..." : "Tactical reload...");
  const heldId = held.item.typeId;
  const timer = system.runTimeout(() => {
    reloads.delete(player.id);
    const current = getHeldWeapon(player);
    if (!current || current.item.typeId !== heldId || current.slot !== held.slot) return;
    const currentState = readState(current.item, current.weapon);
    const wanted = current.weapon.magazine - currentState.ammo + (empty ? 1 : 0);
    const available = takeAmmo(player, current.weapon.ammoId, Math.min(wanted, getAmmoCount(player, current.weapon.ammoId)));
    if (empty && available > 0) {
      currentState.chambered = true;
      currentState.ammo = Math.min(current.weapon.magazine, currentState.ammo + available - 1);
    } else {
      currentState.ammo = Math.min(current.weapon.magazine, currentState.ammo + available);
    }
    saveAndDisplay(player, current, currentState);
    player.playSound(empty ? "tacz:reload.bolt_release" : "tacz:reload.mag_in");
  }, empty ? held.weapon.emptyReloadTicks : held.weapon.reloadTicks);
  reloads.set(player.id, { timer, itemType: heldId, slot: held.slot });
}

function handleCommand(player, text) {
  const command = text.trim().toLowerCase();
  if (command === "!tacz help") {
    player.onScreenDisplay.setActionBar("!tacz reload | mode | ads | inspect");
    return;
  }
  if (command === "!tacz reload") {
    startReload(player);
    return;
  }
  const held = getHeldWeapon(player);
  if (!held) return;
  const state = readState(held.item, held.weapon);
  if (command === "!tacz mode") {
    cycleMode(held.item, held.weapon, state);
    saveAndDisplay(player, held, state);
  } else if (command === "!tacz ads") {
    const aiming = !(aimStates.get(player.id) ?? false);
    aimStates.set(player.id, aiming);
    setAiming(player, aiming);
    player.onScreenDisplay.setActionBar(aiming ? "ADS enabled" : "ADS disabled");
  } else if (command === "!tacz inspect") {
    showAmmo(player, held, state);
    player.playSound("tacz:reload.mag_out", { volume: 0.4, pitch: 0.7 });
  }
}

world.afterEvents.chatSend.subscribe((event) => {
  if (!event.message.toLowerCase().startsWith("!tacz")) return;
  handleCommand(event.sender, event.message);
});

world.afterEvents.itemUse.subscribe((event) => {
  const held = getHeldWeapon(event.source);
  if (!held || held.item.typeId !== event.itemStack.typeId) return;
  const state = readState(held.item, held.weapon);
  if (state.mode === "SEMI") {
    consumeRound(event.source, held, state);
  } else if (state.mode === "BURST") {
    burstRemaining.set(event.source.id, 3);
  }
});

world.afterEvents.playerSpawn.subscribe((event) => {
  resetCamera(event.player);
});

system.runInterval(() => {
  for (const player of world.getPlayers()) {
    const held = getHeldWeapon(player);
    const reload = reloads.get(player.id);
    if (reload && (!held || held.item.typeId !== reload.itemType || held.slot !== reload.slot)) {
      system.clearRun(reload.timer);
      reloads.delete(player.id);
      player.onScreenDisplay.setActionBar("Reload cancelled — weapon changed");
    }
    if (!held) {
      if (aimStates.get(player.id)) {
        aimStates.delete(player.id);
        resetCamera(player);
      }
      continue;
    }
    const state = readState(held.item, held.weapon);
    const burst = burstRemaining.get(player.id) ?? 0;
    if (burst > 0 && !fireTimers.has(player.id)) {
      burstRemaining.set(player.id, burst - 1);
      consumeRound(player, held, state);
      fireTimers.set(player.id, system.runTimeout(() => fireTimers.delete(player.id), held.weapon.interval));
      continue;
    }
    if (burst === 0) burstRemaining.delete(player.id);
    if (state.mode !== "AUTO" || !player.isUsingItem || fireTimers.has(player.id)) continue;
    consumeRound(player, held, state);
    fireTimers.set(player.id, system.runTimeout(() => fireTimers.delete(player.id), held.weapon.interval));
  }
}, 1);

system.runInterval(() => {
  for (const player of world.getPlayers()) {
    const held = getHeldWeapon(player);
    if (!held) continue;
    const state = readState(held.item, held.weapon);
    showAmmo(player, held, state);
  }
}, 10);
