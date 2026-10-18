// Builds the Android app: the web build, copied into android/ and packaged as a signed APK.
//   npm run android                 android/app/build/outputs/apk/release/app-release.apk
//   npm run android -- --install    and installs it on the phone connected over USB
// Needs JDK 21 (JAVA_HOME) and the Android SDK (ANDROID_HOME); see README "Android app".
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const windows = process.platform === 'win32'

// Whole command lines through the shell: npm, npx and gradlew are scripts on Windows.
const run = (command, cwd) => {
  const { status } = spawnSync(command, { cwd, stdio: 'inherit', shell: true })
  if (status !== 0) process.exit(status ?? 1)
}

run('npm run build')
run('npx cap sync android')
// By full path: Windows shells may be set not to look in the current folder.
const gradlew = resolve('android', windows ? 'gradlew.bat' : 'gradlew')
run(`"${gradlew}" assembleRelease --console=plain`, 'android')

const apk = 'android/app/build/outputs/apk/release/app-release.apk'
if (!existsSync(apk)) {
  console.error(
    '\nBuilt, but unsigned: android/keystore.properties is missing (README "Android app").',
  )
  process.exit(1)
}
console.log(`\nAPK: ${apk}`)

if (process.argv.includes('--install')) {
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT
  const adb = sdk ? join(sdk, 'platform-tools', windows ? 'adb.exe' : 'adb') : 'adb'
  run(`"${adb}" install -r "${apk}"`)
}
