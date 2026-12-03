const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');

async function reservarInfografia(db) {
  const token = randomUUID();
  const deadline = Date.now() + 45000;
  let wait = 250;
  do {
    const { data, error } = await db.rpc('claim_project_infographic', { p_token: token });
    if (error) throw error;
    if (data === true) return token;
    await delay(wait);
    wait = Math.min(wait * 2, 2000);
  } while (Date.now() < deadline);
  return null;
}

async function liberarInfografia(db, userId, token) {
  const { error } = await db.from('project_infographic_leases').delete()
    .eq('user_id', userId).eq('owner_token', token);
  if (error) throw error;
}

module.exports = { reservarInfografia, liberarInfografia };
