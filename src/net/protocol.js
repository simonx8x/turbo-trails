// Gemeinsame Protokoll-Konstanten für Client und Server.
export const PROTOCOL_VERSION = 1;
export const NET = {
  STATE_HZ: 20, // Positions-Updates pro Sekunde
  MAX_SPEED: 70, // m/s – plausibles Maximum inkl. Booster (Servervalidierung)
  MIN_AVG_SPEED_LIMIT: 48, // m/s – kein Durchschnitt darüber ist physikalisch möglich
  COUNTDOWN_MS: 4000,
  RECONNECT_GRACE_MS: 10000,
  FINISH_WAIT_MS: 25000,
  LOBBY_TIMEOUT_MS: 90000,
  INTERP_DELAY_MS: 110,
};
export const REWARDS = { win: 60, lose: 20, dnf: 5, draw: 40, forfeitWin: 40 };
