// Resizing on touch (owner, 2026-10-27): touch has no pointer resting on a tile to show its resize dot, so the module
// menu (opened by a finger) has Resize, which shows a big handle on that module until a press anywhere else.
export const sizing = $state<{ id: string | null }>({ id: null });
