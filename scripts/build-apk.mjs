// One command from source to an installable APK: npm run apk → release/zar.apk
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, sep } from 'node:path';

const isWin = process.platform === 'win32';

function firstExisting(paths) {
  return paths.find((p) => p && existsSync(p));
}

const javaHome = firstExisting([
  process.env.JAVA_HOME,
  join('C:', 'Program Files', 'Android', 'Android Studio', 'jbr'),
  join('C:', 'Program Files', 'Java', 'jdk-21'),
]);
const sdk = firstExisting([
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk'),
  join(homedir(), 'Android', 'Sdk'),
  join(homedir(), 'Library', 'Android', 'sdk'),
]);
if (!javaHome) throw new Error('JDK bulunamadı: JAVA_HOME ayarlayın (JDK 21).');
if (!sdk) throw new Error('Android SDK bulunamadı: ANDROID_HOME ayarlayın.');

const env = { ...process.env, JAVA_HOME: javaHome, ANDROID_HOME: sdk };
const run = (cmd, cwd = '.') => {
  process.stdout.write(`\n> ${cmd}\n`);
  execSync(cmd, { cwd, env, stdio: 'inherit' });
};

run('npm run build');
run('npx cap sync android');
run('node scripts/make-icons.mjs --android android/app/src/main/res');
// Forward slashes: valid on every OS and need no escaping in a .properties file.
writeFileSync('android/local.properties', `sdk.dir=${sdk.split(sep).join('/')}\n`);
// Explicit path: Windows may be set not to run programs from the current folder.
run(isWin ? `"${join(process.cwd(), 'android', 'gradlew.bat')}" assembleDebug` : './gradlew assembleDebug', 'android');

mkdirSync('release', { recursive: true });
copyFileSync('android/app/build/outputs/apk/debug/app-debug.apk', 'release/zar.apk');
process.stdout.write('\nAPK hazır: release/zar.apk\n');
