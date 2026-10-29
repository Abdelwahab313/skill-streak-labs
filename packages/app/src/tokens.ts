// The one source of design values for every client (spec FR-015): docs/design/legacy/tokens.json (mobile; the web reads docs/design/tokens.json).
import tokens from '../../../docs/design/legacy/tokens.json';

export { tokens };
export type Tokens = typeof tokens;
export type TypeRole = keyof Tokens['type'];
export type ColorName = keyof Tokens['color'];
