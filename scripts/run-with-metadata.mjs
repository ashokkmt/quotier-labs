import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

process.chdir(resolve(import.meta.dirname, '../apps/desktop'))
const { QL_NAME: name, QL_APP_ID: id, QL_WINDOWS_VERSION: version, QL_LDFLAGS: flags,
  QL_MAC_BUILD: build, QL_PLATFORM_VERSION: platformVersion, WAILS_BIN = 'wails3' } = process.env
const mode = process.argv[2]
const windows = process.platform === 'win32'
const mac = process.platform === 'darwin'
const dev = mode === 'dev'
const company = 'Quotier Labs'
const copyright = 'Copyright © 2026 Quotier Labs'
if (!['Quotier Labs', 'Quotier Labs Beta', 'Quotier Labs Dev'].includes(name) || !flags || !id || !version || !['build', 'dev', 'package'].includes(mode)) {
  throw new Error('Run through the configured Make target')
}
const cli = spawnSync(WAILS_BIN, ['version'], { encoding: 'utf8' })
if (cli.status !== 0 || (cli.stdout + cli.stderr).trim() !== 'v3.1.0') {
  throw new Error('Install wails3 v3.1.0')
}
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' })
const generate = (...args) => run(WAILS_BIN, 'generate', ...args)
const bin = 'build/bin'
const installer = 'build/windows/installer'
const arch = windows && mode === 'package' ? 'amd64' : execFileSync('go', ['env', 'GOARCH'], { encoding: 'utf8' }).trim()
const syso = 'wails_windows_' + arch + '.syso'
const tmp = mkdtempSync('build/.assets-')
mkdirSync(bin, { recursive: true })

function compile(output, target = arch) {
  const args = ['build', '-trimpath', '-o', output]
  if (!dev) args.push('-tags', 'production')
  const ldflags = [flags, dev ? '' : '-s -w', windows ? '-H windowsgui' : ''].join(' ').trim()
  execFileSync('go', [...args, '-ldflags', ldflags, '.'], {
    stdio: 'inherit', env: { ...process.env, GOARCH: target, CGO_ENABLED: '1' },
  })
}

try {
  if (windows) {
    generate('build-assets', '-silent', '-dir', tmp, '-name', 'quotierlabs', '-binaryname', 'quotierlabs',
      '-productcompany', company, '-productname', name, '-productversion', version,
      '-productidentifier', id, '-productcopyright', copyright, '-productdescription', name,
      '-productcomments', 'Offline-first PDF quotation management')
    const manifest = readFileSync('build/windows/wails.exe.manifest', 'utf8')
      .replace('{{.Info.ProductVersion}}.0', version).replace('com.quotierlabs.QuotierLabs.Dev', id)
    writeFileSync(tmp + '/manifest.xml', manifest)
    generate('syso', '-arch', arch, '-icon', 'build/windows/icon.ico', '-manifest', tmp + '/manifest.xml',
      '-info', tmp + '/windows/info.json', '-out', syso)
    compile(bin + '/quotierlabs.exe')
    if (mode === 'package') {
      copyFileSync(tmp + '/windows/nsis/wails_tools.nsh', installer + '/wails_tools.nsh')
      generate('webview2bootstrapper', '-dir', resolve(installer))
      const signing = process.env.QL_RELEASE_BUILD === '1'
      if (signing) run('cmd.exe', '/d', '/c', 'call', '..\\..\\scripts\\windows-sign.cmd', 'build\\bin\\quotierlabs.exe')
      execFileSync('makensis', [...(signing ? ['-DQUOTIER_SIGN_SCRIPT=' + resolve('../../scripts/windows-sign.cmd')] : []),
        '-DWAILS_INSTALL_SCOPE=user', '-DREQUEST_EXECUTION_LEVEL=user',
        '-DARG_WAILS_AMD64_BINARY=' + resolve(bin, 'quotierlabs.exe'), 'project.nsi'],
        { cwd: installer, stdio: 'inherit' })
    }
  } else if (mac && !dev) {
    const contents = tmp + '/Quotier Labs.app/Contents'
    mkdirSync(contents + '/MacOS', { recursive: true })
    mkdirSync(contents + '/Resources')
    const exe = contents + '/MacOS/quotierlabs'
    if (mode === 'package') {
      for (const cpu of ['amd64', 'arm64']) compile(tmp + '/' + cpu, cpu)
      run('lipo', '-create', tmp + '/amd64', tmp + '/arm64', '-output', exe)
    } else compile(exe)
    generate('icons', '-input', 'build/appicon.png', '-macfilename', contents + '/Resources/iconfile.icns',
      '-windowsfilename', tmp + '/icon.ico')
    const plist = readFileSync('build/darwin/Info.plist', 'utf8')
      .replaceAll('{{.Info.ProductName}}', name).replace('{{.OutputFilename}}', 'quotierlabs')
      .replace('{{.Info.Copyright}}', copyright).replace('{{.Info.Comments}}', 'Offline-first PDF quotation management')
      .replace('com.quotierlabs.QuotierLabs.Dev', id)
      .replace(/(<key>CFBundleVersion<\/key><string>)[^<]+/, (_, prefix) => prefix + build)
      .replace(/(<key>CFBundleShortVersionString<\/key><string>)[^<]+/, (_, prefix) => prefix + platformVersion)
    writeFileSync(contents + '/Info.plist', plist)
    const bundle = bin + '/' + name + '.app'
    rmSync(bundle, { recursive: true, force: true })
    renameSync(tmp + '/Quotier Labs.app', bundle)
  } else compile(bin + '/quotierlabs')
} finally {
  if (windows) rmSync(syso, {force: true})
  rmSync(tmp, {recursive: true, force: true})
}
