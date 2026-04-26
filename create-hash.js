const bcrypt = require('bcrypt');

async function createHash() {
    const password = 'admin123';
    const saltRounds = 10;
    const hash = await bcrypt.hash(password, saltRounds);

    console.log('========================================');
    console.log('🔑 كلمة المرور:', password);
    console.log('📝 الهاش الجديد:');
    console.log(hash);
    console.log('========================================');
    console.log('\nانسخ هذا الهاش بالكامل إلى ملف admin.json');
    console.log('\nمثال ملف admin.json:');
    console.log('[');
    console.log('  {');
    console.log('    "id": 1,');
    console.log('    "username": "admin",');
    console.log('    "passwordHash": "' + hash + '",');
    console.log('    "createdAt": "2024-01-01T00:00:00.000Z"');
    console.log('  }');
    console.log(']');
}

createHash();