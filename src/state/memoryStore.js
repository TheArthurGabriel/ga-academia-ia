// MVP: in-memory state (replace with Redis/Postgres later)
const store = new Map();

function getLeadState(phone) {
  return store.get(phone) || { stage: 'new', profile: {}, lastSlots: [] };
}

function setLeadState(phone, state) {
  store.set(phone, state);
}

module.exports = { getLeadState, setLeadState };
