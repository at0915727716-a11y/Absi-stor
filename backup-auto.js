const fs = require('fs').promises;
const path = require('path');

const dataDir = './data';
const backupDir = './backups';

(async() => {
    try {
        await fs.mkdir(backupDir, { recursive: true });
        const files = await fs.readdir(dataDir);
        const date = new Date().toISOString().replace(/[:.]/g, '-');

        for (const file of files) {
            const src = path.join(dataDir, file);
            const dest = path.join(backupDir, `${date}-${file}`);
            await fs.copyFile(src, dest);
            console.log(`✅ نسخ: ${file}`);
        }

        const allBackups = await fs.readdir(backupDir);
        const oldBackups = allBackups.filter(f => {
            const match = f.match(/^(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2})/);
            if (!match) return false;
            const backupDate = new Date(match[1].replace(/-/g, ':'));
            return (Date.now() - backupDate) > 7 * 24 * 60 * 60 * 1000;
        });

        for (const old of oldBackups) {
            await fs.unlink(path.join(backupDir, old));
            console.log(`🗑️ حذف النسخة القديمة: ${old}`);
        }

        console.log('📦 تم النسخ الاحتياطي بنجاح');
    } catch (error) {
        console.error('❌ خطأ في النسخ الاحتياطي:', error);
    }
})();