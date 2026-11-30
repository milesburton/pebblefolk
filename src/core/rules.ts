// Every tuning number in one place. The simulation runs at a fixed 60 ticks per second.

export const TICKS_PER_SECOND = 60;

/** Walkers move one pixel every this many ticks (30 px/s). */
export const WALK_EVERY = 2;
/** Highest step a walker climbs without turning back. */
export const MAX_STEP_UP = 4;
/** Deepest dip a walker follows without starting to fall. */
export const MAX_STEP_DOWN = 4;
/** Height of a pebble's body, for head room and wall checks. */
export const BODY_HEIGHT = 12;

export const FALL_SPEED = 3;
/** A fall longer than this is fatal on landing. */
export const SAFE_FALL = 110;

/** Blockers turn walkers that come this close sideways. */
export const BLOCK_REACH = 6;

export const DIG_EVERY = 6;
/** Diggers clear a shaft this wide, centred on themselves. */
export const DIG_WIDTH = 18;

export const BUILD_EVERY = 8;
export const BRICKS = 12;
export const BRICK_WIDTH = 12;
export const BRICK_HEIGHT = 2;
/** How far a builder steps forward after laying each brick. */
export const BRICK_ADVANCE = 4;

/** How close (sideways) to the exit's centre a pebble must walk to get home. */
export const EXIT_REACH = 6;
export const EXIT_HEIGHT = 16;

/** How far from a click a pebble can be and still be picked. */
export const PICK_RADIUS = 12;
