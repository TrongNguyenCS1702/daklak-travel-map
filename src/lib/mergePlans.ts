/** Gộp lịch người khác gửi vào lịch của mình: liệt kê chỗ khác nhau, rồi áp dụng những dòng được tích. */
import {
  activeSlotKeys,
  isCustom,
  movePlace,
  placeAt,
  removeFromPlan,
  type CustomId,
  type CustomItem,
  type Plan,
  type SlotKey,
} from './itinerary';
import { endIndex } from './sunset';
import { slotLoad } from './timeline';
import type { PlanContext } from './daySummary';

export interface PlanChange {
  /** bạn kia thêm, bỏ, đổi buổi, hay ghi chú ở điểm cả hai cùng có mà mình chưa ghi gì */
  kind: 'them' | 'bo' | 'doi' | 'ghi';
  /** id điểm; mục riêng thì là id trong lịch gộp. */
  id: string;
  /** Buổi trong lịch của mình; null là chưa xếp hoặc chưa có. */
  from: SlotKey | null;
  /** Buổi theo lịch bạn kia; null là chưa xếp (kể cả ngày vượt quá chuyến của mình) hoặc đã bỏ. */
  to: SlotKey | null;
  /** Tên, chỉ có ở mục riêng. */
  title?: string;
  /** Buổi bên bạn kia mà chuyến của mình không có. */
  beyond?: SlotKey;
  /** Ghi chú của bạn kia, chỉ có ở dòng 'ghi'. */
  note?: string;
}

/** Khoá của một dòng khi tích: một điểm vừa đổi buổi vừa có ghi chú là hai dòng. */
export const changeKey = (c: PlanChange) => (c.kind === 'ghi' ? `ghi:${c.id}` : c.id);

const sameItem = (a: CustomItem, b: CustomItem) => a.title === b.title && a.durationMin === b.durationMin;

/** Id của mỗi mục riêng bên kia khi đem sang lịch mình: trùng nội dung thì dùng id của mình, không thì id còn trống. */
function customIds(mine: Plan, theirs: Plan): Map<string, CustomId> {
  const ids = new Map<string, CustomId>();
  const matched = new Set<string>();
  const entries = Object.entries(theirs.custom) as [CustomId, CustomItem][];
  // Cùng id cùng nội dung ghép trước, rồi mới ghép theo nội dung.
  for (const [id, item] of entries) {
    if (isCustom(mine, id) && sameItem(mine.custom[id], item)) {
      ids.set(id, id);
      matched.add(id);
    }
  }
  let n = 1;
  for (const [id, item] of entries) {
    if (ids.has(id)) continue;
    const same = (Object.keys(mine.custom) as CustomId[]).find((m) => !matched.has(m) && sameItem(mine.custom[m], item));
    if (same) {
      ids.set(id, same);
      matched.add(same);
      continue;
    }
    while (Object.hasOwn(mine.custom, `c_${n}`)) n++;
    ids.set(id, `c_${n++}`);
  }
  return ids;
}

/** Thứ tự dòng: thêm, đổi, bỏ, ghi chú; mỗi nhóm theo thứ tự đi. */
export function planDiff(mine: Plan, theirs: Plan): PlanChange[] {
  const ids = customIds(mine, theirs);
  const rename = (id: string) => ids.get(id) ?? id;
  const active = activeSlotKeys(mine.days);
  const slotted = (plan: Plan, keys: SlotKey[]) => keys.flatMap((k) => (plan.slots[k] ?? []).map((id) => ({ id, k })));
  const mineAt = new Map(slotted(mine, active).map(({ id, k }) => [id, k]));
  const theirAll = slotted(theirs, activeSlotKeys(theirs.days)).map(({ id, k }) => ({ id: rename(id), k }));
  const theirAt = new Map(theirAll.map(({ id, k }) => [id, active.includes(k) ? k : null]));
  const beyond = new Map(theirAll.filter(({ k }) => !active.includes(k)).map(({ id, k }) => [id, k]));
  const theirKnows = new Set([...theirAll.map((x) => x.id), ...theirs.unscheduled.map(rename)]);

  const titles = new Map<string, string>([
    ...Object.entries(theirs.custom).map(([id, c]): [string, string] => [rename(id), c.title]),
    ...Object.entries(mine.custom).map(([id, c]): [string, string] => [id, c.title]),
  ]);
  const change = (kind: PlanChange['kind'], id: string, from: SlotKey | null, to: SlotKey | null): PlanChange => ({
    kind,
    id,
    from,
    to,
    ...(titles.has(id) && { title: titles.get(id) }),
    ...(to === null && kind !== 'bo' && beyond.has(id) && { beyond: beyond.get(id) }),
  });

  const added = theirAll
    .filter(({ id }) => !mineAt.has(id))
    // Mình đang để ở "Chưa xếp" và bên kia cũng không có buổi nào cho nó thì không có gì khác.
    .filter(({ id }) => theirAt.get(id) !== null || placeAt(mine, id) === null)
    .map(({ id }) => change('them', id, null, theirAt.get(id)!));
  // Mục bạn kia chỉ để ở "Chưa xếp" mà mình chưa hề có.
  for (const id of theirs.unscheduled.map(rename)) {
    if (!theirAt.has(id) && placeAt(mine, id) === null) added.push(change('them', id, null, null));
  }
  const moved: PlanChange[] = [];
  const removed: PlanChange[] = [];
  for (const [id, from] of mineAt) {
    const to = theirAt.get(id) ?? null;
    if (to === from) continue;
    if (to === null && !theirKnows.has(id)) removed.push(change('bo', id, from, null));
    else moved.push(change('doi', id, from, to));
  }
  // Điểm đã có dòng 'thêm' thì ghi chú đi theo dòng đó.
  const addedIds = new Set(added.map((c) => c.id));
  const noted = Object.entries(theirs.notes).flatMap(([theirId, note]) => {
    const id = rename(theirId);
    if (addedIds.has(id) || mine.notes[id] || !theirKnows.has(id) || placeAt(mine, id) === null) return [];
    return [{ ...change('ghi', id, mineAt.get(id) ?? null, theirAt.get(id) ?? null), note }];
  });
  return [...added, ...moved, ...removed, ...noted];
}

/** Trong những dòng được tích (và dòng đang hỏi), mục nào định vào một buổi mà sẽ rơi sang "Chưa xếp". */
export function bumped(mine: Plan, theirs: Plan, accept: ReadonlySet<string>, ctx: PlanContext): Set<string> {
  const changes = planDiff(mine, theirs);
  const all = new Set<string>();
  const run = (keys: ReadonlySet<string>, only?: string) => {
    const merged = mergePlan(mine, theirs, keys, ctx);
    for (const c of changes) {
      if (c.to === null || !keys.has(changeKey(c)) || (only && changeKey(c) !== only)) continue;
      if (placeAt(merged, c.id) === 'unscheduled') all.add(c.id);
    }
  };
  run(accept);
  // Dòng chưa tích: thử tích riêng nó thêm vào.
  for (const c of changes) if (!accept.has(changeKey(c))) run(new Set([...accept, changeKey(c)]), changeKey(c));
  return all;
}

const dayPart = (slot: SlotKey) => slot.split('-')[0];
const CITY = new Set(['trung-tam', 'ven-bmt']);

/**
 * Dòng tích sẵn: ghi chú, và điểm được thêm mà còn chỗ. Không tích sẵn dòng đổi thứ đang có (chuyển, bỏ),
 * cũng không tích điểm thêm đi cùng vùng xa với một điểm bạn kia chuyển sang ngày đó: thêm một mình thì
 * lạc cụm. Không chắc thì để trống.
 */
export function defaultTicks(mine: Plan, theirs: Plan, ctx: PlanContext): Set<string> {
  const changes = planDiff(mine, theirs);
  const cluster = (id: string) => ctx.places.find((p) => p.id === id)?.cluster;
  const moves = changes.filter((c) => c.kind === 'doi' && c.to !== null);
  const ticked = new Set(changes.filter((c) => c.kind === 'ghi').map(changeKey));
  for (const c of changes) {
    if (c.kind !== 'them' || c.beyond) continue;
    const area = cluster(c.id);
    const split =
      c.to !== null &&
      area !== undefined &&
      !CITY.has(area) &&
      moves.some((m) => cluster(m.id) === area && dayPart(m.to!) === dayPart(c.to!) && dayPart(m.from!) !== dayPart(c.to!));
    if (split) continue;
    const next = new Set([...ticked, c.id]);
    const merged = mergePlan(mine, theirs, next, ctx);
    const full = changes.some((x) => x.to !== null && next.has(changeKey(x)) && placeAt(merged, x.id) === 'unscheduled');
    if (!full) ticked.add(c.id);
  }
  return ticked;
}

export function mergePlan(mine: Plan, theirs: Plan, accept: ReadonlySet<string>, ctx: PlanContext): Plan {
  const ids = customIds(mine, theirs);
  const rename = (id: string) => ids.get(id) ?? id;
  const known = new Set(ctx.places.map((p) => p.id));
  const changes = planDiff(mine, theirs).filter((c) => accept.has(changeKey(c)));
  const theirCustom = new Map(Object.entries(theirs.custom).map(([id, item]) => [rename(id), item]));
  const theirList = (slot: SlotKey) => (theirs.slots[slot] ?? []).map(rename);

  let next = mine;
  const added: string[] = [];
  for (const c of changes) {
    if (c.kind === 'ghi') continue;
    if (c.kind === 'bo') {
      next = removeFromPlan(next, c.id);
      continue;
    }
    const custom = theirCustom.get(c.id);
    if (custom && !isCustom(next, c.id)) next = { ...next, custom: { ...next.custom, [c.id]: { ...custom } } };
    else if (!custom && !isCustom(next, c.id) && !known.has(c.id)) continue;
    if (c.to === null) {
      next = movePlace(next, c.id, 'unscheduled', Infinity);
      continue;
    }
    // Chen sau mục đứng trước nó ở lịch bạn kia; không có thì trước mục đứng sau.
    const order = theirList(c.to);
    const at = order.indexOf(c.id);
    const list = (next.slots[c.to] ?? []).filter((x) => x !== c.id);
    const prev = order.slice(0, at).reverse().find((x) => list.includes(x));
    const after = order.slice(at + 1).find((x) => list.includes(x));
    const index = prev !== undefined ? list.indexOf(prev) + 1 : after !== undefined ? list.indexOf(after) : endIndex(next, c.to, ctx.places, c.id);
    next = movePlace(next, c.id, c.to, index);
    added.push(c.id);
  }

  // Buổi nào quá tải thêm vì các mục mới thì đẩy mục mới sau cùng sang "Chưa xếp".
  const over = (plan: Plan, key: SlotKey) => {
    const load = slotLoad(plan, key, ctx.places, ctx.drive);
    return Math.max(0, load.usedMin - load.capacityMin);
  };
  for (let i = added.length - 1; i >= 0; i--) {
    const slot = placeAt(next, added[i]);
    if (slot && slot !== 'unscheduled' && over(next, slot) > over(mine, slot)) next = movePlace(next, added[i], 'unscheduled', Infinity);
  }

  const notes = { ...next.notes };
  // Chỉ ghi chú đi theo dòng đã tích: điểm được thêm, hay chính dòng ghi chú.
  const noteTaken = new Set(changes.filter((c) => c.kind === 'them' || c.kind === 'ghi').map((c) => c.id));
  for (const [id, note] of Object.entries(theirs.notes)) {
    const key = rename(id);
    if (noteTaken.has(key) && !notes[key] && placeAt(next, key) !== null) notes[key] = note;
  }
  return { ...next, notes };
}
