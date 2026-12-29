require('dotenv').config({ path: __dirname + '/../.env' });
const { createClient } = require('@supabase/supabase-js');

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function resetPassword() {
  const email = process.env.SUPERADMIN_EMAIL || 'Superadmin@elvia.lat';
  const newPassword = process.env.SUPERADMIN_NEW_PASSWORD;

  if (!newPassword || newPassword.length < 12) {
    console.error('Error: define SUPERADMIN_NEW_PASSWORD (mínimo 12 caracteres) en el entorno.');
    process.exit(1);
  }

  console.log(`Resetting password for: ${email}`);

  const { data: { users } } = await supabaseAdmin.auth.admin.listUsers();
  const existingUser = users.find(u => u.email.toLowerCase() === email.toLowerCase());

  if (!existingUser) {
      console.log('User not found.');
      return;
  }

  const { error } = await supabaseAdmin.auth.admin.updateUserById(
    existingUser.id,
    { password: newPassword }
  );

  if (error) {
      console.error('Error updating password:', error.message);
  } else {
      console.log('Password successfully updated!');
  }
}

resetPassword();
