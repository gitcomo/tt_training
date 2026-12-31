// @ts-check

// @typedef {'LEFT' | 'RIGHT' | 'SUB_1' | 'SUB_2' | 'SUB_3'} LogicalButton

/**
 * @typedef {'TOPSPIN' | 'FLAT' | 'PUSH' | 'REPLAY' | 'RESTART'} LogicalButton
 * @typedef {'down' | 'up'} InputPhase
 * @typedef {'gamepad' | 'keyboard' | 'ui'} InputSourceType
 * @typedef {'press' | 'release' | 'longpress' | 'doubletap'} GestureType
 * @typedef {'SWING_TOPSPIN' | 'SWING_FLAT' | 'SWING_BACKSPIN' | 'REPLAY' | 'TOGGLE_PLAY' | 'RESTART'} DomainAction
 *
 * @typedef {{ readonly kind: 'button', readonly index: number }} PhysicalButton
 * @typedef {{ readonly kind: 'axis', readonly index: number, readonly dir: -1 | 1, readonly threshold: number }} PhysicalAxis
 * @typedef {PhysicalButton | PhysicalAxis} PhysicalGamepadInput
 *
 * @typedef {{ readonly physical: PhysicalGamepadInput, readonly logical: LogicalButton }} GamepadBinding
 *
 * @typedef {Object} NormalizedInputEvent
 * @property {LogicalButton} control
 * @property {InputPhase} phase
 * @property {number} tsMs
 * @property {InputSourceType} source
 *
 * @typedef {Object} GestureEvent
 * @property {LogicalButton} control
 * @property {GestureType} gesture
 * @property {number} tsMs
 * @property {InputSourceType} source
 * @property {number} [durationMs]
 */

/** @param {number} index @returns {PhysicalButton} */
const btn = (index) => Object.freeze({ kind: 'button', index });

/** @param {number} index @param {-1 | 1} dir @param {number} [threshold] @returns {PhysicalAxis} */
const axis = (index, dir, threshold = 0.5) =>
  Object.freeze({ kind: 'axis', index, dir, threshold });

/**
 * 1계층 물리 입력 상수 (8BitDo Micro D 모드)
 * - 버튼으로 잡히면 btn(번호), 축으로 잡히면 axis(번호, -1|1)로 여기만 수정
 */
export const PAD_INPUT = Object.freeze({
  A:          btn(0),
  B:          btn(1),
  X:          btn(2),
  Y:          btn(3),
  TRG_LEFT1:    btn(4),
  TRG_RIGHT1:   btn(5),
  TRG_LEFT2:    btn(6),
  TRG_RIGHT2:   btn(7),
  MINUS:      btn(8),
  PLUS:     btn(9),
  DPAD_LEFT:  axis(0, -1),
  DPAD_RIGHT: axis(0, 1),
  DPAD_UP:  axis(1, -1),
  DPAD_DOWN: axis(1, 1),
});

/** 키보드 물리 키코드 상수 */
export const KB_CODE = Object.freeze({
  ARROW_LEFT:  'ArrowLeft',
  ARROW_RIGHT: 'ArrowRight',
  KEY_R:       'KeyR',
});

/** 논리 버튼 상수 (물리 장치·탁구 기능과 독립) */

//export const LOGICAL_BTN = Object.freeze(
//  /** @type {const} */ ({
//    LEFT:  'LEFT',
//    RIGHT: 'RIGHT',
//    SUB_1: 'SUB_1',
//    SUB_2: 'SUB_2',
//    SUB_3: 'SUB_3',
//  })
//);

export const LOGICAL_BTN = Object.freeze(
  /** @type {const} */ ({
    TOPSPIN:  'TOPSPIN',
    FLAT: 'FLAT',
    PUSH: 'PUSH',
    REPLAY: 'REPLAY',
    RESTART: 'RESTART',
  })
);

/** @type {Record<string, LogicalButton>} */
export const KEYBOARD_BINDINGS = {
//  [KB_CODE.ARROW_LEFT]:  LOGICAL_BTN.LEFT,
//  [KB_CODE.ARROW_RIGHT]: LOGICAL_BTN.RIGHT,
//  [KB_CODE.KEY_R]:       LOGICAL_BTN.SUB_1,
};

/**
 * 게임패드 물리 입력(버튼·축 혼합) → 논리 버튼 매핑
 * @type {readonly GamepadBinding[]}
 */
export const GAMEPAD_BINDINGS = Object.freeze([
  { physical: PAD_INPUT.A,  logical: LOGICAL_BTN.TOPSPIN },
  { physical: PAD_INPUT.DPAD_LEFT, logical: LOGICAL_BTN.TOPSPIN },
  { physical: PAD_INPUT.DPAD_UP, logical: LOGICAL_BTN.TOPSPIN },
  { physical: PAD_INPUT.Y, logical: LOGICAL_BTN.FLAT },
  { physical: PAD_INPUT.DPAD_RIGHT, logical: LOGICAL_BTN.PUSH },
  { physical: PAD_INPUT.DPAD_DOWN, logical: LOGICAL_BTN.PUSH },
  { physical: PAD_INPUT.B, logical: LOGICAL_BTN.REPLAY },
  { physical: PAD_INPUT.MINUS, logical: LOGICAL_BTN.RESTART },
]);

/**
 * 3계층: (논리 버튼 + 제스처) → 도메인 액션 매핑
 * @type {Record<string, DomainAction>}
 */
export const ACTION_BINDINGS = {
  [`${LOGICAL_BTN.TOPSPIN}:press`]:  'SWING_TOPSPIN',
  [`${LOGICAL_BTN.FLAT}:press`]: 'SWING_FLAT',
  [`${LOGICAL_BTN.PUSH}:press`]: 'SWING_BACKSPIN',
  [`${LOGICAL_BTN.REPLAY}:press`]: 'REPLAY',
  [`${LOGICAL_BTN.RESTART}:press`]: 'RESTART',
};